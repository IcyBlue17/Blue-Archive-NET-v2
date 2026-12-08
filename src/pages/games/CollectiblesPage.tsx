import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Check,
  ChevronDown,
  ChevronUp,
  Heart,
  ImagePlus,
  Layers,
  LockOpen,
  RotateCcw,
  Save,
  Search,
  Sparkles,
  Swords,
  Unlock,
  Upload,
  Wand2,
  X,
} from 'lucide-react'
import { ApiError, apiSdx, apiV2, getPortraitUrl } from '@/api/client'
import { cn } from '@/lib/cn'
import { type GameId } from '@/lib/config'
import { useI18n } from '@/lib/i18n'
import { usePageEnter, useStaggerReveal } from '@/lib/motion'
import {
  CHU3_APPEARANCE_FIELD_ORDER,
  CHU3_MATE_NONE_ID,
  CHU3_TROPHY_SUB_FIELDS,
  CHU3_TROPHY_SUB_NONE_ID,
  CHU3_TROPHY_FIELDS,
  MAI2_MODAL_FIELDS,
  ON9_APPEARANCE_FIELD_ORDER,
  buildChu3CatalogOptions,
  buildChu3OwnedRows,
  buildMai2CatalogOptions,
  buildMai2OwnedRows,
  buildOn9CatalogOptions,
  buildOn9OwnedRows,
  chu3CollectibleHasImage,
  chu3CollectibleImageUrl,
  chu3TrophyFrameUrl,
  getCollectibleFieldLabel,
  isOn9EquippableChara,
  loadChu3CollectibleCatalog,
  loadMai2CollectibleCatalog,
  loadOn9CollectibleCatalog,
  mai2CollectibleHasImage,
  mai2CollectibleImageUrl,
  on9CollectibleHasImage,
  on9CollectibleImageUrl,
  parseMai2CharaSlots,
  resolveChu3ItemName,
  resolveMai2ItemName,
  resolveOn9ItemName,
  type Chu3CatalogItemMeta,
  type Chu3CollectibleCatalog,
  type CollectibleOption,
  type CollectibleSelectRow,
  type Mai2CollectibleCatalog,
  type On9CardCatalogMeta,
  type On9CollectibleCatalog,
  type UserItemRow,
} from '@/lib/collectibleAssets'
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
  Pagination,
  SectionHeader,
  Select,
  Switch,
  Tab,
  TabList,
  TabPanel,
  Tabs,
  toast,
} from '@/components/ui'
import { GameIcon } from '@/components/GameIcon'
import { PortraitCropDialog } from '@/components/PortraitCropDialog'
import { GameSwitcher, getErrMessage } from './shared'

type CollectibleGame = 'chu3' | 'mai2' | 'ongeki'

interface GenericUserBox {
  user?: Record<string, unknown>
  items?: UserItemRow[]
  characters?: number[]
  characterRows?: Array<{
    characterId: number
    level?: number
    awakening?: number
    useCount?: number
    intimateLevel?: number
    costumeId?: number
    attachmentId?: number
  }>
  mateRows?: Array<{ mateId: number; level?: number }>
  mates?: Array<{ mateId: number; level?: number }>
  partners?: number[]
  intimateRows?: Array<{
    partnerId: number
    intimateLevel?: number
    intimateCountRewarded?: number
  }>
  cards?: Array<{
    cardId: number
    level?: number
    maxLevel?: number
    exp?: number
    digitalStock?: number
    kaikaDate?: string
    choKaikaDate?: string
    skillId?: number
  }>
  decks?: Array<{
    deckId: number
    cardId1: number
    cardId2: number
    cardId3: number
  }>
}

interface Chu3FavoriteBox {
  music?: number[]
  character?: number[]
  characterMax?: number
}

interface PortraitStatus {
  hasPortrait: boolean
  updatedAtMs: number
  dataUrl?: string
}

type ModalTarget =
  | { kind: 'field'; field: string }
  | { kind: 'mai2CharaSlot'; slotIndex: number }
  | { kind: 'on9DeckSlot'; deckId: number; slotKey: 'cardId1' | 'cardId2' | 'cardId3' }

interface CardTrainingForm {
  cardId: number
  level: number
  maxLevel: number
  exp: number
  digitalStock: number
  skillId: number
  kaika: 0 | 1
  choKaika: 0 | 1
}

function isCollectibleGame(v: string | undefined): v is CollectibleGame {
  return v === 'chu3' || v === 'mai2' || v === 'ongeki'
}

function readUnlockAll(game: CollectibleGame): boolean {
  if (typeof window === 'undefined') return true
  try {
    // Default ON: users can freely pick any collectible even if unowned
    return window.localStorage.getItem(`banet-${game}-unlock-all`) !== '0'
  } catch {
    return true
  }
}

function writeUnlockAll(game: CollectibleGame, next: boolean) {
  try {
    window.localStorage.setItem(`banet-${game}-unlock-all`, next ? '1' : '0')
  } catch {
    // ignore storage quota errors
  }
}

function rarityTone(rarity?: string): 'warning' | 'info' | 'success' | 'neutral' {
  if (rarity === 'SSR') return 'warning'
  if (rarity === 'SR') return 'info'
  if (rarity === 'R') return 'success'
  return 'neutral'
}

function TrophyPlate({
  title,
  explain,
  rareType,
  compact = false,
}: {
  title: string
  explain?: string
  rareType?: number
  compact?: boolean
}) {
  const frameUrl = chu3TrophyFrameUrl(rareType)
  return (
    <div
      title={explain || title}
      className={cn(
        'relative flex items-center justify-center overflow-hidden rounded-lg border border-border/70 bg-surface-subtle select-none',
        compact ? 'h-8 px-2.5' : 'h-16 px-4',
      )}
    >
      <img loading="lazy" decoding="async"
        src={frameUrl}
        alt=""
        aria-hidden
        className="absolute inset-0 h-full w-full object-fill pointer-events-none"
      />
      <div className="relative z-10 flex flex-col items-center justify-center text-center min-w-0 max-w-full">
        <span
          className={cn(
            'font-semibold tracking-tight text-slate-900 truncate max-w-full drop-shadow-[0_1px_0_rgba(255,255,255,0.65)]',
            compact ? 'text-[11px] leading-none' : 'text-xs',
          )}
        >
          {title}
        </span>
      </div>
    </div>
  )
}

export function CollectiblesPage({
  embedded = false,
  game: propGame,
}: {
  embedded?: boolean
  game?: CollectibleGame
} = {}) {
  const params = useParams<{ game?: string }>()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const { bi, locale, t } = useI18n()

  const derivedGame: CollectibleGame = propGame ?? (isCollectibleGame(params.game) ? params.game : 'chu3')
  const [game, setGame] = useState<CollectibleGame>(derivedGame)
  const [unlockAll, setUnlockAll] = useState<boolean>(() => readUnlockAll(derivedGame))
  const [on9SubTab, setOn9SubTab] = useState<'loadout' | 'decks' | 'training' | 'intimacy'>('loadout')

  // Loadout draft state
  const [draft, setDraft] = useState<Record<string, number>>({})
  const [charaSlotDraft, setCharaSlotDraft] = useState<number[] | null>(null)

  // Modal state
  const [modalTarget, setModalTarget] = useState<ModalTarget | null>(null)

  const [prevDerivedGame, setPrevDerivedGame] = useState<CollectibleGame>(derivedGame)
  if (derivedGame !== prevDerivedGame) {
    setPrevDerivedGame(derivedGame)
    setGame(derivedGame)
  }

  const [prevGameForReset, setPrevGameForReset] = useState<CollectibleGame>(game)
  if (game !== prevGameForReset) {
    setPrevGameForReset(game)
    setUnlockAll(readUnlockAll(game))
    setDraft({})
    setCharaSlotDraft(null)
    setModalTarget(null)
  }
  const [modalSearch, setModalSearch] = useState('')
  const [modalPage, setModalPage] = useState(0)
  const [modalOwnedFilter, setModalOwnedFilter] = useState<'all' | 'owned' | 'unowned'>('all')
  const [modalWorksFilter, setModalWorksFilter] = useState<string>('ALL')
  const [modalRarityFilter, setModalRarityFilter] = useState<string>('ALL')
  const [showCustomId, setShowCustomId] = useState(false)
  const [customIdInput, setCustomIdInput] = useState('')
  const [chu3CharLevel, setChu3CharLevel] = useState('50')

  // ONGEKI deck draft state & training/search
  const [deckDrafts, setDeckDrafts] = useState<Record<number, { cardId1: number; cardId2: number; cardId3: number }>>({})
  const [trainSearch, setTrainSearch] = useState('')
  const [trainRarity, setTrainRarity] = useState<string>('ALL')
  const [trainPage, setTrainPage] = useState(0)
  const [trainingModal, setTrainingModal] = useState<CardTrainingForm | null>(null)
  const [intimacyInputs, setIntimacyInputs] = useState<Record<number, number>>({})
  const [outfitDrafts, setOutfitDrafts] = useState<Record<number, { costumeId: number; attachmentId: number }>>({})

  const portraitInputRef = useRef<HTMLInputElement>(null)
  const [cropFile, setCropFile] = useState<File | null>(null)
  const pageRef = useRef<HTMLDivElement>(null)

  // Queries
  const boxQuery = useQuery({
    queryKey: ['user-box', game],
    queryFn: () =>
      game === 'ongeki'
        ? apiV2<GenericUserBox>(`/api/v2/game/${game}/user-box`)
        : apiSdx<GenericUserBox>(`/api/sdx/game/${game}/box`),
    retry: (count, err) => !(err instanceof ApiError && err.status < 500) && count < 2,
  })

  const chu3CatalogQuery = useQuery({
    queryKey: ['collectible-catalog', 'chu3'],
    enabled: game === 'chu3',
    queryFn: loadChu3CollectibleCatalog,
    staleTime: 10 * 60_000,
  })

  const mai2CatalogQuery = useQuery({
    queryKey: ['collectible-catalog', 'mai2'],
    enabled: game === 'mai2',
    queryFn: loadMai2CollectibleCatalog,
    staleTime: 10 * 60_000,
  })

  const on9CatalogQuery = useQuery({
    queryKey: ['collectible-catalog', 'ongeki'],
    enabled: game === 'ongeki',
    queryFn: loadOn9CollectibleCatalog,
    staleTime: 10 * 60_000,
  })

  const chu3FavQuery = useQuery({
    queryKey: ['chu3', 'favorites'],
    enabled: game === 'chu3',
    queryFn: () => apiSdx<Chu3FavoriteBox>('/api/sdx/game/chu3/favorites'),
  })

  const portraitQuery = useQuery({
    queryKey: ['mai2', 'my-portrait'],
    enabled: game === 'mai2',
    queryFn: () => apiSdx<PortraitStatus>('/api/sdx/game/mai2/portrait'),
  })

  const box = boxQuery.data
  const serverUser = useMemo(() => (box?.user ?? {}) as Record<string, unknown>, [box])
  const userItems = useMemo(() => (Array.isArray(box?.items) ? box.items : []), [box])
  const ownedCharIds = useMemo(() => {
    const fromIds = Array.isArray(box?.characters) ? box.characters : []
    const fromRows = Array.isArray(box?.characterRows) ? box.characterRows.map((r) => r.characterId) : []
    return [...new Set([...fromIds, ...fromRows])]
  }, [box])

  const charLevelMap = useMemo(() => {
    const m = new Map<number, { level: number; awakening?: number; useCount?: number }>()
    for (const r of box?.characterRows ?? []) {
      m.set(r.characterId, {
        level: r.level ?? 1,
        awakening: r.awakening,
        useCount: r.useCount,
      })
    }
    return m
  }, [box])

  const on9OwnedCardMap = useMemo(
    () => new Map((box?.cards ?? []).map((c) => [c.cardId, c] as const)),
    [box],
  )

  const mergedUser = useMemo<Record<string, unknown>>(
    () => ({ ...serverUser, ...draft }),
    [serverUser, draft],
  )

  const serverCharaSlots = useMemo(() => parseMai2CharaSlots(serverUser.charaSlot), [serverUser.charaSlot])
  const currentCharaSlots = charaSlotDraft ?? serverCharaSlots

  const isCharaSlotDirty = useMemo(() => {
    if (game !== 'mai2' || !charaSlotDraft) return false
    return charaSlotDraft.some((id, i) => id !== (serverCharaSlots[i] ?? 0))
  }, [game, charaSlotDraft, serverCharaSlots])

  const dirtyFields = useMemo(() => {
    const list: Array<{ field: string; value: string }> = []
    for (const [k, v] of Object.entries(draft)) {
      const serverVal = Number(serverUser[k] ?? 0) || 0
      if (v !== serverVal) {
        list.push({ field: k, value: String(v) })
      }
    }
    if (isCharaSlotDirty && charaSlotDraft) {
      list.push({ field: 'charaSlot', value: charaSlotDraft.join(',') })
    }
    return list
  }, [draft, serverUser, isCharaSlotDirty, charaSlotDraft])

  const isDirty = dirtyFields.length > 0

  // Initialize ONGEKI deck / intimacy / outfit local drafts from server box
  useEffect(() => {
    if (game !== 'ongeki' || !box) return
    const nextDecks: Record<number, { cardId1: number; cardId2: number; cardId3: number }> = {}
    for (const deckId of [1, 2, 3]) {
      const found = box.decks?.find((d) => d.deckId === deckId)
      nextDecks[deckId] = {
        cardId1: found?.cardId1 ?? 0,
        cardId2: found?.cardId2 ?? 0,
        cardId3: found?.cardId3 ?? 0,
      }
    }
    setDeckDrafts(nextDecks)

    const intMap: Record<number, number> = {}
    const outMap: Record<number, { costumeId: number; attachmentId: number }> = {}
    for (const row of box.characterRows ?? []) {
      intMap[row.characterId] = row.intimateLevel ?? 1
      outMap[row.characterId] = {
        costumeId: row.costumeId ?? 0,
        attachmentId: row.attachmentId ?? 0,
      }
    }
    setIntimacyInputs(intMap)
    setOutfitDrafts(outMap)
  }, [game, box])

  // Computed owned rows per game
  const chu3Catalog: Chu3CollectibleCatalog | null = chu3CatalogQuery.data ?? null
  const mai2Catalog: Mai2CollectibleCatalog | null = mai2CatalogQuery.data ?? null
  const on9Catalog: On9CollectibleCatalog | null = on9CatalogQuery.data ?? null

  const ownedRows = useMemo<CollectibleSelectRow[]>(() => {
    if (!box) return []
    if (game === 'chu3') {
      const mates = box.mateRows ?? box.mates ?? []
      return buildChu3OwnedRows(userItems, ownedCharIds, mates, serverUser, chu3Catalog)
    }
    if (game === 'mai2') {
      const partners =
        box.partners ?? (box.intimateRows ? box.intimateRows.map((r) => r.partnerId) : [])
      return buildMai2OwnedRows(userItems, ownedCharIds, partners, serverUser, mai2Catalog)
    }
    const ownedCards = (box.cards ?? []).map((c) => c.cardId)
    return buildOn9OwnedRows(userItems, ownedCards, ownedCharIds, serverUser, on9Catalog)
  }, [box, game, userItems, ownedCharIds, serverUser, chu3Catalog, mai2Catalog, on9Catalog])

  const ownedIdsByField = useMemo(() => {
    const map = new Map<string, Set<number>>()
    for (const row of ownedRows) {
      map.set(row.field, new Set(row.options.map((o) => o.itemId)))
    }
    return map
  }, [ownedRows])

  const portraitSrc = useMemo(() => {
    const st = portraitQuery.data
    if (!st?.hasPortrait) return null
    if (st.dataUrl) return st.dataUrl
    return getPortraitUrl(st.updatedAtMs)
  }, [portraitQuery.data])

  // Sync page-level GSAP reveal when standalone
  usePageEnter(pageRef, [embedded ? 'static' : game])

  // Mutations
  const saveLoadoutMut = useMutation({
    mutationFn: async () => {
      for (const item of dirtyFields) {
        if (game === 'chu3' && item.field === 'characterId') {
          const id = Number(item.value) || 0
          if (id > 0 && !ownedIdsByField.get('characterId')?.has(id)) {
            await apiSdx(`/api/sdx/game/chu3/characters/${id}`, {
              method: 'PUT',
              body: { level: Math.max(1, Number(chu3CharLevel) || 50) },
            })
          }
        } else if (game === 'ongeki' && item.field === 'cardId') {
          const id = Number(item.value) || 0
          if (id > 0 && !ownedIdsByField.get('cardId')?.has(id)) {
            await apiV2('/api/v2/game/ongeki/user-card-unlock', {
              query: { cardId: id },
            })
          }
        } else if (game === 'ongeki' && item.field === 'characterId') {
          const id = Number(item.value) || 0
          if (id > 0 && !ownedIdsByField.get('characterId')?.has(id)) {
            await apiV2('/api/v2/game/ongeki/user-character-unlock', {
              query: { characterId: id },
            })
          }
        }
        await apiSdx(`/api/sdx/game/${game}/detail`, {
          method: 'PATCH',
          body: { [item.field]: item.value },
        })
      }
    },
    onSuccess: () => {
      setDraft({})
      setCharaSlotDraft(null)
      void qc.invalidateQueries({ queryKey: ['user-box', game] })
      void qc.invalidateQueries({ queryKey: ['game', game, 'summary'] })
      void qc.invalidateQueries({ queryKey: ['avatar', 'default'] })
      toast.success(bi('外观与收藏品设置已保存', 'Loadout saved'))
    },
    onError: (err) => toast.error(getErrMessage(err)),
  })

  const chu3CharUnlockMut = useMutation({
    mutationFn: ({ characterId, level }: { characterId: number; level: number }) =>
      apiSdx<{ characterId: number; level: number; isNewUnlock: boolean }>(`/api/sdx/game/chu3/characters/${characterId}`, {
        method: 'PUT',
        body: { level },
      }),
    onSuccess: (res) => {
      void qc.invalidateQueries({ queryKey: ['user-box', 'chu3'] })
      toast.success(
        res.isNewUnlock
          ? bi(`已解锁角色 #${res.characterId} (Lv.${res.level})`, `Unlocked #${res.characterId} (Lv.${res.level})`, `#${res.characterId} を解放しました（Lv.${res.level}）`)
          : bi(`角色 #${res.characterId} 等级已设为 Lv.${res.level}`, `Updated #${res.characterId} to Lv.${res.level}`, `#${res.characterId} を Lv.${res.level} に変更しました`),
      )
    },
    onError: (err) => toast.error(getErrMessage(err)),
  })

  const chu3FavToggleMut = useMutation({
    mutationFn: ({ id, isFav }: { id: number; isFav: boolean }) =>
      apiSdx(`/api/sdx/game/chu3/favorites/character/${id}`, { method: isFav ? 'DELETE' : 'PUT' }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['chu3', 'favorites'] })
    },
    onError: (err) => toast.error(getErrMessage(err)),
  })

  const uploadPortraitMut = useMutation({
    mutationFn: async (file: File) => {
      const fd = new FormData()
      fd.append('file', file)
      return apiSdx<PortraitStatus>('/api/sdx/game/mai2/portrait', { method: 'PUT', formData: fd })
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['mai2', 'my-portrait'] })
      setDraft((prev) => ({ ...prev, iconId: 10 }))
      setCropFile(null)
      toast.success(bi('头像已上传并切至自定义头像 (#10)', 'Portrait uploaded & set to Icon #10'))
    },
    onError: (err) => toast.error(getErrMessage(err)),
  })

  const on9UnlockCardMut = useMutation({
    mutationFn: (cardId: number) =>
      apiV2('/api/v2/game/ongeki/user-card-unlock', { query: { cardId } }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['user-box', 'ongeki'] })
      toast.success(bi('卡牌已解锁', 'Card unlocked'))
    },
    onError: (err) => toast.error(getErrMessage(err)),
  })

  const on9CardTrainingMut = useMutation({
    mutationFn: (form: CardTrainingForm) =>
      apiV2('/api/v2/game/ongeki/user-card-training-set', { query: { ...form } }),
    onSuccess: () => {
      setTrainingModal(null)
      void qc.invalidateQueries({ queryKey: ['user-box', 'ongeki'] })
      toast.success(bi('卡牌数值已更新', 'Card training saved'))
    },
    onError: (err) => toast.error(getErrMessage(err)),
  })

  const on9DeckSaveMut = useMutation({
    mutationFn: async (deck: { deckId: number; cardId1: number; cardId2: number; cardId3: number }) => {
      for (const cid of [deck.cardId1, deck.cardId2, deck.cardId3]) {
        if (cid > 0 && !on9OwnedCardMap.has(cid)) {
          await apiV2('/api/v2/game/ongeki/user-card-unlock', { query: { cardId: cid } })
        }
      }
      return apiV2('/api/v2/game/ongeki/user-deck-set', { query: deck })
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['user-box', 'ongeki'] })
      toast.success(bi('卡组已保存', 'Deck saved'))
    },
    onError: (err) => toast.error(getErrMessage(err)),
  })

  const on9IntimateSaveMut = useMutation({
    mutationFn: ({ characterId, intimateLevel }: { characterId: number; intimateLevel: number }) =>
      apiV2('/api/v2/game/ongeki/user-character-intimate-set', {
        query: { characterId, intimateLevel },
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['user-box', 'ongeki'] })
      toast.success(bi('亲密度已更新', 'Intimacy updated'))
    },
    onError: (err) => toast.error(getErrMessage(err)),
  })

  const on9OutfitSaveMut = useMutation({
    mutationFn: ({ characterId, costumeId, attachmentId }: { characterId: number; costumeId: number; attachmentId: number }) =>
      apiV2('/api/v2/game/ongeki/user-character-outfit-set', {
        query: { characterId, costumeId, attachmentId },
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['user-box', 'ongeki'] })
      toast.success(bi('服装与饰品已保存', 'Outfit saved'))
    },
    onError: (err) => toast.error(getErrMessage(err)),
  })

  // Helpers
  const resolveName = (field: string, itemId: number): string => {
    if (game === 'chu3') return resolveChu3ItemName(field, itemId, chu3Catalog, bi('未设置', 'None'))
    if (game === 'mai2') return resolveMai2ItemName(field, itemId, mai2Catalog)
    return resolveOn9ItemName(field, itemId, on9Catalog)
  }

  const resolveImage = (field: string, itemId: number): string | null => {
    if (game === 'chu3') return chu3CollectibleImageUrl(field, itemId, chu3Catalog)
    if (game === 'mai2') {
      if (field === 'iconId' && itemId === 10 && portraitSrc) return portraitSrc
      return mai2CollectibleImageUrl(field, itemId, mai2Catalog, portraitQuery.data)
    }
    return on9CollectibleImageUrl(field, itemId, on9Catalog)
  }

  const hasImageForField = (field: string): boolean => {
    if (game === 'chu3') return chu3CollectibleHasImage(field)
    if (game === 'mai2') return mai2CollectibleHasImage(field)
    return on9CollectibleHasImage(field)
  }

  const openPicker = (target: ModalTarget) => {
    setModalTarget(target)
    setModalSearch('')
    setModalPage(0)
    setModalOwnedFilter('all')
    setModalWorksFilter('ALL')
    setModalRarityFilter('ALL')
    setShowCustomId(false)

    let currentVal: number
    if (target.kind === 'field') {
      currentVal = Number(mergedUser[target.field] ?? 0) || 0
    } else if (target.kind === 'mai2CharaSlot') {
      currentVal = currentCharaSlots[target.slotIndex] ?? 0
    } else {
      currentVal = deckDrafts[target.deckId]?.[target.slotKey] ?? 0
    }
    setCustomIdInput(currentVal ? String(currentVal) : '')
    if (game === 'chu3' && target.kind === 'field' && target.field === 'characterId' && currentVal > 0) {
      setChu3CharLevel(String(charLevelMap.get(currentVal)?.level ?? 50))
    }
  }

  const applySelection = (itemId: number) => {
    if (!modalTarget) return
    if (modalTarget.kind === 'field') {
      setDraft((prev) => ({ ...prev, [modalTarget.field]: itemId }))
    } else if (modalTarget.kind === 'mai2CharaSlot') {
      const next = [...currentCharaSlots]
      while (next.length < 5) next.push(0)
      next[modalTarget.slotIndex] = itemId
      setCharaSlotDraft(next)
    } else {
      const { deckId, slotKey } = modalTarget
      setDeckDrafts((prev) => ({
        ...prev,
        [deckId]: {
          ...(prev[deckId] ?? { cardId1: 0, cardId2: 0, cardId3: 0 }),
          [slotKey]: itemId,
        },
      }))
    }
    setModalTarget(null)
  }

  // Modal options list
  const modalLogicalField = useMemo(() => {
    if (!modalTarget) return ''
    if (modalTarget.kind === 'field') return modalTarget.field
    if (modalTarget.kind === 'mai2CharaSlot') return 'charaSlot'
    return 'cardId'
  }, [modalTarget])

  const modalCurrentValue = useMemo(() => {
    if (!modalTarget) return 0
    if (modalTarget.kind === 'field') return Number(mergedUser[modalTarget.field] ?? 0) || 0
    if (modalTarget.kind === 'mai2CharaSlot') return currentCharaSlots[modalTarget.slotIndex] ?? 0
    return deckDrafts[modalTarget.deckId]?.[modalTarget.slotKey] ?? 0
  }, [modalTarget, mergedUser, currentCharaSlots, deckDrafts])

  const modalAllOptions = useMemo<CollectibleOption[]>(() => {
    if (!modalTarget) return []
    const subTrophyNone = game === 'chu3' && CHU3_TROPHY_SUB_FIELDS.has(modalLogicalField)
    const noneOpt: CollectibleOption = { itemId: CHU3_TROPHY_SUB_NONE_ID, name: bi('无', 'None') }
    if (!unlockAll) {
      const owned = ownedRows.find((r) => r.field === modalLogicalField)?.options ?? []
      if (!subTrophyNone) return owned
      return [noneOpt, ...owned.filter((o) => o.itemId !== CHU3_TROPHY_SUB_NONE_ID)]
    }
    let catalogOpts: CollectibleOption[] = []
    if (game === 'chu3' && chu3Catalog) {
      catalogOpts = buildChu3CatalogOptions(modalLogicalField, chu3Catalog)
    } else if (game === 'mai2' && mai2Catalog) {
      catalogOpts = buildMai2CatalogOptions(modalLogicalField, mai2Catalog)
    } else if (game === 'ongeki' && on9Catalog) {
      catalogOpts = buildOn9CatalogOptions(modalLogicalField, on9Catalog, mergedUser)
    }
    const map = new Map<number, CollectibleOption>()
    for (const o of ownedRows.find((r) => r.field === modalLogicalField)?.options ?? []) {
      map.set(o.itemId, o)
    }
    for (const o of catalogOpts) {
      if (!map.has(o.itemId)) map.set(o.itemId, o)
    }
    if (modalLogicalField === 'mateId' && game === 'chu3' && !map.has(CHU3_MATE_NONE_ID)) {
      map.set(CHU3_MATE_NONE_ID, { itemId: CHU3_MATE_NONE_ID, name: bi('无', 'None') })
    }
    if (subTrophyNone) {
      map.delete(CHU3_TROPHY_SUB_NONE_ID)
      return [noneOpt, ...map.values()]
    }
    return [...map.values()]
  }, [modalTarget, unlockAll, ownedRows, modalLogicalField, game, chu3Catalog, mai2Catalog, on9Catalog, mergedUser, bi])

  const chu3WorksList = useMemo(() => {
    if (game !== 'chu3' || modalLogicalField !== 'characterId' || !chu3Catalog) return []
    const works = new Set<string>()
    for (const c of chu3Catalog.character) {
      if (c.worksName) works.add(c.worksName)
    }
    return [...works]
  }, [game, modalLogicalField, chu3Catalog])

  const modalFilteredOptions = useMemo(() => {
    const ownedSet = ownedIdsByField.get(modalLogicalField) ?? new Set<number>()
    const q = modalSearch.trim().toLowerCase()
    return modalAllOptions.filter((opt) => {
      const isOwned = ownedSet.has(opt.itemId) || opt.itemId === 0 || opt.itemId === CHU3_MATE_NONE_ID || opt.itemId === CHU3_TROPHY_SUB_NONE_ID
      if (unlockAll && modalOwnedFilter === 'owned' && !isOwned) return false
      if (unlockAll && modalOwnedFilter === 'unowned' && isOwned) return false

      if (game === 'chu3' && modalLogicalField === 'characterId' && modalWorksFilter !== 'ALL') {
        const meta = chu3Catalog?.byKey.chara?.[String(opt.itemId)]
        if (meta?.worksName !== modalWorksFilter) return false
      }
      if (game === 'ongeki' && modalLogicalField === 'cardId' && modalRarityFilter !== 'ALL') {
        const meta = on9Catalog?.byKey.card?.[String(opt.itemId)]
        if (meta?.rarity !== modalRarityFilter) return false
      }
      if (!q) return true
      if (String(opt.itemId).includes(q)) return true
      if (opt.name.toLowerCase().includes(q)) return true
      if (game === 'chu3' && modalLogicalField === 'characterId') {
        const meta = chu3Catalog?.byKey.chara?.[String(opt.itemId)]
        if (meta?.worksName?.toLowerCase().includes(q)) return true
      }
      if (game === 'ongeki' && modalLogicalField === 'cardId') {
        const meta = on9Catalog?.byKey.card?.[String(opt.itemId)]
        if (meta?.charaName?.toLowerCase().includes(q)) return true
      }
      return false
    })
  }, [
    modalAllOptions,
    ownedIdsByField,
    modalLogicalField,
    unlockAll,
    modalOwnedFilter,
    modalSearch,
    game,
    modalWorksFilter,
    chu3Catalog,
    modalRarityFilter,
    on9Catalog,
  ])

  const modalPageSize = hasImageForField(modalLogicalField) ? 12 : 24
  const modalTotalPages = Math.max(1, Math.ceil(modalFilteredOptions.length / modalPageSize))
  const modalPagedOptions = modalFilteredOptions.slice(
    modalPage * modalPageSize,
    (modalPage + 1) * modalPageSize,
  )

  useEffect(() => {
    setModalPage(0)
  }, [modalSearch, modalOwnedFilter, modalWorksFilter, modalRarityFilter])

  // ONGEKI Card Training combined list
  const on9TrainingRows = useMemo(() => {
    if (game !== 'ongeki') return []
    const q = trainSearch.trim().toLowerCase()
    const list: Array<{ cardId: number; meta?: On9CardCatalogMeta; owned?: NonNullable<GenericUserBox['cards']>[number] }> = []
    if (unlockAll && on9Catalog?.card.length) {
      const seen = new Set<number>()
      for (const meta of on9Catalog.card) {
        seen.add(meta.id)
        list.push({ cardId: meta.id, meta, owned: on9OwnedCardMap.get(meta.id) })
      }
      for (const owned of box?.cards ?? []) {
        if (!seen.has(owned.cardId)) {
          list.push({ cardId: owned.cardId, meta: on9Catalog.byKey.card?.[String(owned.cardId)], owned })
        }
      }
    } else {
      for (const owned of box?.cards ?? []) {
        list.push({ cardId: owned.cardId, meta: on9Catalog?.byKey.card?.[String(owned.cardId)], owned })
      }
    }

    return list.filter((item) => {
      if (trainRarity !== 'ALL' && item.meta?.rarity !== trainRarity) return false
      if (!q) return true
      if (String(item.cardId).includes(q)) return true
      if (item.meta?.name?.toLowerCase().includes(q)) return true
      if (item.meta?.charaName?.toLowerCase().includes(q)) return true
      return false
    })
  }, [game, trainSearch, trainRarity, unlockAll, on9Catalog, on9OwnedCardMap, box])

  const TRAIN_PAGE_SIZE = 12
  const trainTotalPages = Math.max(1, Math.ceil(on9TrainingRows.length / TRAIN_PAGE_SIZE))
  const trainPagedRows = on9TrainingRows.slice(trainPage * TRAIN_PAGE_SIZE, (trainPage + 1) * TRAIN_PAGE_SIZE)

  // ONGEKI characters for intimacy/outfit
  const on9IntimacyCharas = useMemo(() => {
    if (game !== 'ongeki') return []
    const ids = new Set<number>(ownedCharIds.filter((id) => isOn9EquippableChara(id, on9Catalog?.byKey.chara?.[String(id)])))
    if (unlockAll && on9Catalog) {
      for (const c of on9Catalog.chara) {
        if (isOn9EquippableChara(c.id, c)) ids.add(c.id)
      }
    }
    return [...ids].sort((a, b) => a - b)
  }, [game, ownedCharIds, unlockAll, on9Catalog])

  const handleGameChange = (next: GameId) => {
    if (!isCollectibleGame(next)) return
    setGame(next)
    if (!embedded) navigate(`/games/${next}/collection`)
  }

  const fieldOrder: readonly string[] = (
    game === 'chu3'
      ? CHU3_APPEARANCE_FIELD_ORDER
      : game === 'mai2'
        ? MAI2_MODAL_FIELDS
        : ON9_APPEARANCE_FIELD_ORDER
  ).filter((field) => !(game === 'chu3' && field === 'frameId'))

  const chu3FavCharSet = useMemo(() => new Set(chu3FavQuery.data?.character ?? []), [chu3FavQuery.data?.character])

  if (boxQuery.isLoading) {
    return <PageSkeleton />
  }

  // No save for this game: the editors would only fail on save, so explain instead.
  if (boxQuery.isError) {
    return (
      <div className="space-y-4">
        {!embedded ? (
          <PageHeader
            title={bi('收藏品与外观', 'Collectibles & Loadout')}
            badge={<GameIcon game={game} size={20} />}
            actions={<GameSwitcher value={game} onChange={handleGameChange} allowedGames={['chu3', 'mai2', 'ongeki']} />}
          />
        ) : null}
        <EmptyState
          title={bi('还没有可编辑的收藏品', 'Nothing to customise yet')}
          description={
            boxQuery.error instanceof ApiError && boxQuery.error.status === 404
              ? bi('这个游戏还没有存档。先在机台上玩一局，存档建立后就能在这里换称号、头像和外观。', 'There is no save for this game yet. Play once on a cabinet and you can change titles, icons and loadout here.')
              : boxQuery.error instanceof Error
                ? boxQuery.error.message
                : undefined
          }
        />
      </div>
    )
  }

  const handleMaxOutCard = (cardId: number, currentSkillId?: number) => {
    on9CardTrainingMut.mutate({
      cardId,
      level: 70,
      maxLevel: 70,
      exp: 999999,
      digitalStock: 5,
      skillId: currentSkillId || on9Catalog?.byKey.card?.[String(cardId)]?.choKaikaSkillId || 1,
      kaika: 1,
      choKaika: 1,
    })
  }

  return (
    <div ref={pageRef} className="space-y-4">
      <PortraitCropDialog
        file={cropFile}
        busy={uploadPortraitMut.isPending}
        onConfirm={(f) => uploadPortraitMut.mutate(f)}
        onClose={() => setCropFile(null)}
      />
      {!embedded ? (
        <PageHeader
          title={bi('收藏品与外观', 'Collectibles & Loadout')}
          badge={<GameIcon game={game} size={20} />}
          actions={
            <GameSwitcher
              value={game}
              onChange={handleGameChange}
              allowedGames={['chu3', 'mai2', 'ongeki']}
            />
          }
        />
      ) : null}

      {/* Control Strip: Free Selection Switch + Save / Reset */}
      <Card padding="sm" className="flex flex-wrap items-center justify-between gap-3">
        <label className="flex items-center gap-2.5 cursor-pointer select-none">
          <Switch
            checked={unlockAll}
            onCheckedChange={(checked) => {
              setUnlockAll(checked)
              writeUnlockAll(game, checked)
            }}
            label={bi('允许选择未拥有收藏品', 'Allow selecting unowned items')}
          />
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-fg">
            <LockOpen className="h-3.5 w-3.5 text-accent" />
            {bi('可自由选择全部收藏品（含未拥有）', 'Allow any collectible (even if unowned)')}
          </span>
        </label>

        <div className="flex items-center gap-2">
          {isDirty ? (
            <Button
              size="sm"
              variant="outline"
              disabled={saveLoadoutMut.isPending}
              onClick={() => {
                setDraft({})
                setCharaSlotDraft(null)
              }}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {bi('重置', 'Reset')}
            </Button>
          ) : null}
          <Button
            size="sm"
            variant="primary"
            disabled={!isDirty}
            loading={saveLoadoutMut.isPending}
            onClick={() => saveLoadoutMut.mutate()}
          >
            <Save className="h-3.5 w-3.5" />
            {bi('保存更改', 'Save Changes')}
            {isDirty ? <span className="ml-0.5 font-mono">({dirtyFields.length})</span> : null}
          </Button>
        </div>
      </Card>

      {/* ONGEKI has sub-tabs; CHU3 and MAI2 go straight to rich loadout grids */}
      {game === 'ongeki' ? (
        <Tabs value={on9SubTab} onValueChange={(v) => setOn9SubTab(v as typeof on9SubTab)} variant="pill">
          <TabList>
            <Tab value="loadout">
              <Sparkles className="h-3.5 w-3.5" />
              {bi('外观装备', 'Loadout')}
            </Tab>
            <Tab value="decks" badge={3}>
              <Layers className="h-3.5 w-3.5" />
              {bi('卡组编队', 'Decks')}
            </Tab>
            <Tab value="training" badge={box?.cards?.length ?? 0}>
              <Swords className="h-3.5 w-3.5" />
              {bi('卡牌强化', 'Card Training')}
            </Tab>
            <Tab value="intimacy" badge={on9IntimacyCharas.length}>
              <Heart className="h-3.5 w-3.5" />
              {bi('亲密度与换装', 'Intimacy & Outfit')}
            </Tab>
          </TabList>

          <TabPanel value="loadout" className="space-y-4">
            <LoadoutGrid
              game={game}
              fields={fieldOrder}
              mergedUser={mergedUser}
              serverUser={serverUser}
              draft={draft}
              locale={locale}
              bi={bi}
              charLevelMap={charLevelMap}
              resolveName={resolveName}
              resolveImage={resolveImage}
              hasImageForField={hasImageForField}
              chu3Catalog={chu3Catalog}
              onPick={(field) => openPicker({ kind: 'field', field })}
            />
          </TabPanel>

          <TabPanel value="decks" className="space-y-4">
            <div className="grid gap-4 lg:grid-cols-3">
              {[1, 2, 3].map((deckId) => {
                const d = deckDrafts[deckId] ?? { cardId1: 0, cardId2: 0, cardId3: 0 }
                return (
                  <Card key={deckId} className="space-y-3">
                    <SectionHeader
                      title={`Deck ${deckId}`}
                      action={
                        <Button
                          size="xs"
                          variant="primary"
                          loading={on9DeckSaveMut.isPending}
                          onClick={() => on9DeckSaveMut.mutate({ deckId, ...d })}
                        >
                          <Save className="h-3 w-3" />
                          {t('common.save')}
                        </Button>
                      }
                    />
                    <div className="space-y-2">
                      {(['cardId1', 'cardId2', 'cardId3'] as const).map((slotKey, idx) => {
                        const cid = d[slotKey]
                        const cardMeta = on9Catalog?.byKey.card?.[String(cid)]
                        const cardStat = on9OwnedCardMap.get(cid)
                        const img = resolveImage('cardId', cid)
                        return (
                          <div
                            key={slotKey}
                            className="flex items-center gap-2.5 rounded-lg border border-border bg-surface-subtle/40 p-2"
                          >
                            {img ? (
                              <img loading="lazy" decoding="async"
                                src={img}
                                alt=""
                                className="h-11 w-11 rounded-md border border-border object-cover shrink-0"
                              />
                            ) : (
                              <div className="h-11 w-11 rounded-md border border-border bg-surface flex items-center justify-center text-[11px] font-mono text-fg-subtle shrink-0">
                                S{idx + 1}
                              </div>
                            )}
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5">
                                <span className="text-[10px] font-mono text-fg-subtle">Slot {idx + 1}</span>
                                {cardMeta?.rarity ? (
                                  <Badge tone={rarityTone(cardMeta.rarity)}>{cardMeta.rarity}</Badge>
                                ) : null}
                                {cardStat?.level ? (
                                  <Badge tone="neutral" mono>
                                    Lv.{cardStat.level}
                                  </Badge>
                                ) : null}
                              </div>
                              <div className="text-xs font-medium text-fg truncate">
                                {cid > 0 ? resolveName('cardId', cid) : bi('空槽位', 'Empty')}
                              </div>
                            </div>
                            <Button
                              size="xs"
                              variant="outline"
                              onClick={() => openPicker({ kind: 'on9DeckSlot', deckId, slotKey })}
                            >
                              {bi('更改', 'Change')}
                            </Button>
                          </div>
                        )
                      })}
                    </div>
                  </Card>
                )
              })}
            </div>
          </TabPanel>

          <TabPanel value="training" className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex-1 min-w-[200px]">
                <Input
                  value={trainSearch}
                  onChange={(e) => {
                    setTrainSearch(e.target.value)
                    setTrainPage(0)
                  }}
                  leadingIcon={<Search className="h-3.5 w-3.5" />}
                  placeholder={bi('搜索卡牌名称、角色或 ID...', 'Search card name, character or ID...')}
                />
              </div>
              <div className="flex items-center gap-1 rounded-lg border border-border bg-surface-subtle p-1">
                {['ALL', 'SSR', 'SR', 'R', 'N'].map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => {
                      setTrainRarity(r)
                      setTrainPage(0)
                    }}
                    className={cn(
                      'rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer',
                      trainRarity === r ? 'bg-surface text-fg shadow-xs' : 'text-fg-muted hover:text-fg',
                    )}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>

            {trainPagedRows.length === 0 ? (
              <EmptyState title={bi('没有匹配的卡牌', 'No matching cards')} />
            ) : (
              <>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {trainPagedRows.map(({ cardId, meta, owned }) => {
                    const img = resolveImage('cardId', cardId)
                    const isChoKaika = Boolean(owned?.choKaikaDate && !owned.choKaikaDate.startsWith('0000'))
                    const isKaika = Boolean(owned?.kaikaDate && !owned.kaikaDate.startsWith('0000'))
                    return (
                      <Card key={cardId} padding="sm" className="flex items-start gap-3">
                        {img ? (
                          <img loading="lazy" decoding="async"
                            src={img}
                            alt={meta?.name ?? `#${cardId}`}
                            className="h-14 w-14 rounded-lg border border-border object-cover shrink-0"
                          />
                        ) : null}
                        <div className="min-w-0 flex-1 space-y-1.5">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {meta?.rarity ? <Badge tone={rarityTone(meta.rarity)}>{meta.rarity}</Badge> : null}
                            {meta?.attribute ? <Badge tone="neutral">{meta.attribute}</Badge> : null}
                          </div>
                          <div className="text-xs font-semibold text-fg truncate">
                            {meta?.name ?? `#${cardId}`}
                          </div>
                          {owned ? (
                            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-fg-muted font-mono">
                              <span>
                                Lv.{owned.level ?? 1}/{owned.maxLevel ?? 70}
                              </span>
                              <span>Stock {owned.digitalStock ?? 0}</span>
                              {isChoKaika ? (
                                <Badge tone="warning">{bi('超Kaika', 'ChoKaika')}</Badge>
                              ) : isKaika ? (
                                <Badge tone="info">{bi('Kaika', 'Kaika')}</Badge>
                              ) : null}
                            </div>
                          ) : (
                            <Badge tone="neutral">{bi('未拥有', 'Unowned')}</Badge>
                          )}
                          <div className="flex items-center gap-1.5 pt-0.5">
                            {owned ? (
                              <>
                                <Button
                                  size="xs"
                                  variant="primary"
                                  disabled={on9CardTrainingMut.isPending}
                                  onClick={() => handleMaxOutCard(cardId, owned.skillId)}
                                >
                                  <Wand2 className="h-3 w-3" />
                                  {bi('一键拉满', 'Max')}
                                </Button>
                                <Button
                                  size="xs"
                                  variant="outline"
                                  onClick={() =>
                                    setTrainingModal({
                                      cardId,
                                      level: owned.level ?? 1,
                                      maxLevel: owned.maxLevel ?? 70,
                                      exp: owned.exp ?? 0,
                                      digitalStock: owned.digitalStock ?? 1,
                                      skillId: owned.skillId ?? 1,
                                      kaika: isKaika ? 1 : 0,
                                      choKaika: isChoKaika ? 1 : 0,
                                    })
                                  }
                                >
                                  {bi('编辑', 'Edit')}
                                </Button>
                              </>
                            ) : (
                              <Button
                                size="xs"
                                variant="outline"
                                loading={on9UnlockCardMut.isPending}
                                onClick={() => on9UnlockCardMut.mutate(cardId)}
                              >
                                <Unlock className="h-3 w-3" />
                                {bi('解锁卡牌', 'Unlock')}
                              </Button>
                            )}
                          </div>
                        </div>
                      </Card>
                    )
                  })}
                </div>
                <Pagination
                  page={trainPage}
                  totalPages={trainTotalPages}
                  total={on9TrainingRows.length}
                  onPageChange={setTrainPage}
                />
              </>
            )}
          </TabPanel>

          <TabPanel value="intimacy" className="space-y-4">
            <div className="grid gap-3 md:grid-cols-2">
              {on9IntimacyCharas.map((charaId) => {
                const name = resolveName('characterId', charaId)
                const img = resolveImage('characterId', charaId)
                const intVal = intimacyInputs[charaId] ?? 1
                const outfit = outfitDrafts[charaId] ?? { costumeId: 0, attachmentId: 0 }
                const costumes = (on9Catalog?.costume ?? []).filter(
                  (c) => !c.charaId || Number(c.charaId) === charaId,
                )
                const attachments = (on9Catalog?.attachment ?? []).filter(
                  (a) => !a.attachCharaIds || a.attachCharaIds.includes(charaId),
                )
                return (
                  <Card key={charaId} className="space-y-3">
                    <div className="flex items-center gap-3">
                      {img ? (
                        <img loading="lazy" decoding="async"
                          src={img}
                          alt={name}
                          className="h-12 w-12 rounded-lg border border-border object-cover shrink-0"
                        />
                      ) : null}
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-semibold text-fg truncate">{name}</div>
                      </div>
                      <Badge tone="accent" mono>
                        Intimacy {intVal}
                      </Badge>
                    </div>

                    <div className="flex items-end gap-2">
                      <Field label={bi('亲密度等级', 'Intimacy Level')} className="flex-1">
                        <Input
                          type="number"
                          min={0}
                          max={9999}
                          className="font-mono"
                          value={intVal}
                          onChange={(e) =>
                            setIntimacyInputs((prev) => ({
                              ...prev,
                              [charaId]: Math.max(0, Number(e.target.value) || 0),
                            }))
                          }
                        />
                      </Field>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          setIntimacyInputs((prev) => ({ ...prev, [charaId]: intVal + 10 }))
                        }
                      >
                        +10
                      </Button>
                      <Button
                        size="sm"
                        variant="primary"
                        loading={on9IntimateSaveMut.isPending}
                        onClick={() =>
                          on9IntimateSaveMut.mutate({ characterId: charaId, intimateLevel: intVal })
                        }
                      >
                        {t('common.save')}
                      </Button>
                    </div>

                    <div className="grid gap-2 sm:grid-cols-2 items-end border-t border-border pt-3">
                      <Field label={bi('服装', 'Costume')}>
                        <Select
                          value={String(outfit.costumeId)}
                          onChange={(e) =>
                            setOutfitDrafts((prev) => ({
                              ...prev,
                              [charaId]: { ...outfit, costumeId: Number(e.target.value) || 0 },
                            }))
                          }
                        >
                          <option value="0">—</option>
                          {costumes.map((c) => (
                            <option key={c.id} value={String(c.id)}>
                              {c.name || `#${c.id}`}
                            </option>
                          ))}
                        </Select>
                      </Field>
                      <Field label={bi('饰品', 'Attachment')}>
                        <Select
                          value={String(outfit.attachmentId)}
                          onChange={(e) =>
                            setOutfitDrafts((prev) => ({
                              ...prev,
                              [charaId]: { ...outfit, attachmentId: Number(e.target.value) || 0 },
                            }))
                          }
                        >
                          <option value="0">—</option>
                          {attachments.map((a) => (
                            <option key={a.id} value={String(a.id)}>
                              {a.name || `#${a.id}`}
                            </option>
                          ))}
                        </Select>
                      </Field>
                      <div className="sm:col-span-2 flex justify-end">
                        <Button
                          size="xs"
                          variant="outline"
                          loading={on9OutfitSaveMut.isPending}
                          onClick={() =>
                            on9OutfitSaveMut.mutate({
                              characterId: charaId,
                              costumeId: outfit.costumeId,
                              attachmentId: outfit.attachmentId,
                            })
                          }
                        >
                          <Save className="h-3 w-3" />
                          {bi('保存换装', 'Save Outfit')}
                        </Button>
                      </div>
                    </div>
                  </Card>
                )
              })}
            </div>
          </TabPanel>
        </Tabs>
      ) : (
        <div className="space-y-4">
          {/* Equipped Loadout Grid */}
          <LoadoutGrid
            game={game}
            fields={fieldOrder}
            mergedUser={mergedUser}
            serverUser={serverUser}
            draft={draft}
            locale={locale}
            bi={bi}
            charLevelMap={charLevelMap}
            resolveName={resolveName}
            resolveImage={resolveImage}
            hasImageForField={hasImageForField}
            chu3Catalog={chu3Catalog}
            onPick={(field) => openPicker({ kind: 'field', field })}
          />

          {/* maimai DX 5-slot charaSlot team & Cabinet Portrait uploader */}
          {game === 'mai2' ? (
            <div className="grid gap-4 lg:grid-cols-3">
              <Card className="lg:col-span-2 space-y-3">
                <SectionHeader
                  title={bi('旅行伙伴编队 (charaSlot)', 'Character Team Slots')}
                  meta={isCharaSlotDirty ? bi('有未保存更改', 'Unsaved') : undefined}
                />
                <div className="grid gap-2.5 grid-cols-2 sm:grid-cols-5">
                  {Array.from({ length: 5 }, (_, idx) => {
                    const cid = currentCharaSlots[idx] ?? 0
                    const img = resolveImage('charaSlot', cid)
                    const stats = cid > 0 ? charLevelMap.get(cid) : undefined
                    const dirtySlot = cid !== (serverCharaSlots[idx] ?? 0)
                    return (
                      <div
                        key={idx}
                        className={cn(
                          'relative flex flex-col items-center gap-2 rounded-lg border p-2.5 transition-colors',
                          dirtySlot ? 'border-accent bg-accent/5' : 'border-border bg-surface-subtle/30',
                        )}
                      >
                        <div className="flex w-full items-center justify-between text-[10px] font-mono text-fg-subtle">
                          <span>Slot {idx + 1}</span>
                          {cid > 0 ? (
                            <button
                              type="button"
                              aria-label="Clear slot"
                              onClick={() => {
                                const next = [...currentCharaSlots]
                                while (next.length < 5) next.push(0)
                                next[idx] = 0
                                setCharaSlotDraft(next)
                              }}
                              className="text-fg-subtle hover:text-danger cursor-pointer"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          ) : null}
                        </div>
                        {img ? (
                          <img loading="lazy" decoding="async"
                            src={img}
                            alt=""
                            className="aspect-[3/4] w-full rounded-lg border border-border object-contain bg-surface-subtle"
                          />
                        ) : (
                          <div className="aspect-[3/4] w-full rounded-lg border border-dashed border-border flex items-center justify-center text-[11px] text-fg-subtle">
                            —
                          </div>
                        )}
                        <div className="w-full text-center min-w-0">
                          <div className="text-xs font-medium text-fg truncate">
                            {cid > 0 ? resolveName('charaSlot', cid) : bi('空位', 'Empty')}
                          </div>
                          {stats ? (
                            <div className="text-[10px] font-mono text-fg-subtle">
                              Lv.{stats.level} ★{stats.awakening ?? 0}
                            </div>
                          ) : null}
                        </div>
                        <Button
                          size="xs"
                          variant="outline"
                          className="w-full"
                          onClick={() => openPicker({ kind: 'mai2CharaSlot', slotIndex: idx })}
                        >
                          {bi('更改', 'Change')}
                        </Button>
                      </div>
                    )
                  })}
                </div>
              </Card>

              <Card className="space-y-3">
                <SectionHeader title={bi('机台头像 (Icon #10)', 'Cabinet Portrait (Icon #10)')} />
                <div className="flex items-center gap-3">
                  {portraitSrc ? (
                    <img loading="lazy" decoding="async"
                      src={portraitSrc}
                      alt="Cabinet Portrait"
                      className="h-20 w-20 rounded-xl border border-border object-cover shrink-0 bg-surface-subtle"
                    />
                  ) : (
                    <div className="h-20 w-20 rounded-xl border border-dashed border-border flex items-center justify-center text-fg-subtle shrink-0">
                      <ImagePlus className="h-6 w-6" />
                    </div>
                  )}
                  <div className="space-y-2 min-w-0 flex-1">
                    <div className="text-xs text-fg-muted">
                      {portraitSrc
                        ? bi('已上传自定义机台头像，选择 Icon #10 即可生效。', 'Uploaded. Equip Icon #10 and save.')
                        : bi('上传 PNG / JPG 图片作为机台结算自定义头像。', 'Upload an image as your cabinet portrait.')}
                    </div>
                    <input
                      ref={portraitInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0]
                        if (file) setCropFile(file)
                        e.target.value = ''
                      }}
                    />
                    <div className="flex flex-wrap gap-1.5">
                      <Button
                        size="xs"
                        variant="outline"
                        loading={uploadPortraitMut.isPending}
                        onClick={() => portraitInputRef.current?.click()}
                      >
                        <Upload className="h-3 w-3" />
                        {bi('上传图片', 'Upload')}
                      </Button>
                      <Button
                        size="xs"
                        variant={Number(mergedUser.iconId ?? 0) === 10 ? 'primary' : 'outline'}
                        onClick={() => setDraft((prev) => ({ ...prev, iconId: 10 }))}
                      >
                        <Check className="h-3 w-3" />
                        {bi('设为头像 #10', 'Use #10')}
                      </Button>
                    </div>
                  </div>
                </div>
              </Card>
            </div>
          ) : null}
        </div>
      )}

      {/* Searchable & Paginated Picker Dialog */}
      <Dialog
        open={modalTarget != null}
        onClose={() => setModalTarget(null)}
        title={bi(
          `选择${getCollectibleFieldLabel(modalLogicalField, 'zh')}`,
          `Select ${getCollectibleFieldLabel(modalLogicalField, 'en')}`,
          `${getCollectibleFieldLabel(modalLogicalField, 'ja')}を選択`,
        )}
        size="xl"
        bodyClassName="flex flex-col gap-3 min-h-0 overflow-hidden"
        footer={
          <div className="flex flex-wrap items-center justify-between gap-3 w-full">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowCustomId((v) => !v)}
                className="inline-flex items-center gap-1 text-xs text-fg-muted hover:text-fg cursor-pointer"
              >
                {showCustomId ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                {bi('手动输入 ID', 'Custom ID')}
              </button>
              {showCustomId ? (
                <div className="flex items-center gap-1.5">
                  <Input
                    type="number"
                    value={customIdInput}
                    onChange={(e) => setCustomIdInput(e.target.value)}
                    placeholder="ID"
                    className="w-28 font-mono h-8 text-xs"
                  />
                  <Button
                    size="xs"
                    variant="primary"
                    onClick={() => {
                      const n = parseInt(customIdInput, 10)
                      if (Number.isFinite(n)) applySelection(n)
                    }}
                  >
                    {bi('确定', 'Apply')}
                  </Button>
                </div>
              ) : null}
            </div>
            <Pagination
              page={modalPage}
              totalPages={modalTotalPages}
              total={modalFilteredOptions.length}
              onPageChange={setModalPage}
              className="pt-0"
            />
          </div>
        }
      >
        {/* Filter bar */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="flex-1 min-w-[200px]">
            <Input
              value={modalSearch}
              onChange={(e) => setModalSearch(e.target.value)}
              leadingIcon={<Search className="h-3.5 w-3.5" />}
              placeholder={bi('搜索名称或 ID...', 'Search name or ID...')}
              autoFocus
            />
          </div>

          {chu3WorksList.length > 0 ? (
            <Select
              value={modalWorksFilter}
              onChange={(e) => setModalWorksFilter(e.target.value)}
              className="w-40"
            >
              <option value="ALL">{bi('全部作品', 'All Works')}</option>
              {chu3WorksList.map((w) => (
                <option key={w} value={w}>
                  {w}
                </option>
              ))}
            </Select>
          ) : null}

          {game === 'ongeki' && modalLogicalField === 'cardId' ? (
            <Select
              value={modalRarityFilter}
              onChange={(e) => setModalRarityFilter(e.target.value)}
              className="w-28"
            >
              <option value="ALL">ALL</option>
              {['SSR', 'SR', 'R', 'N'].map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </Select>
          ) : null}

          {unlockAll ? (
            <div className="flex items-center gap-1 rounded-lg border border-border bg-surface-subtle p-1">
              {(['all', 'owned', 'unowned'] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setModalOwnedFilter(k)}
                  className={cn(
                    'rounded-md px-2 py-1 text-xs font-medium transition-colors cursor-pointer',
                    modalOwnedFilter === k ? 'bg-surface text-fg shadow-xs' : 'text-fg-muted hover:text-fg',
                  )}
                >
                  {k === 'all'
                    ? bi('全部', 'All')
                    : k === 'owned'
                      ? bi('已拥有', 'Owned')
                      : bi('未拥有', 'Unowned')}
                </button>
              ))}
            </div>
          ) : null}
        </div>

        {/* CHU3 Character quick level + favorite controls when picking characterId */}
        {game === 'chu3' && modalLogicalField === 'characterId' && modalCurrentValue > 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-surface-subtle/50 px-3 py-2 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-xs font-medium text-fg truncate">
                {resolveName('characterId', modalCurrentValue)}
              </span>
              <Badge tone={charLevelMap.has(modalCurrentValue) ? 'success' : 'neutral'} mono>
                {charLevelMap.has(modalCurrentValue)
                  ? `Lv.${charLevelMap.get(modalCurrentValue)!.level}`
                  : bi('未解锁', 'Locked')}
              </Badge>
            </div>
            <div className="flex items-center gap-1.5">
              <Input
                type="number"
                min={1}
                max={999}
                value={chu3CharLevel}
                onChange={(e) => setChu3CharLevel(e.target.value)}
                className="w-20 h-7 text-xs font-mono"
              />
              <Button
                size="xs"
                variant="outline"
                loading={chu3CharUnlockMut.isPending}
                onClick={() =>
                  chu3CharUnlockMut.mutate({
                    characterId: modalCurrentValue,
                    level: Math.max(1, Number(chu3CharLevel) || 1),
                  })
                }
              >
                <Unlock className="h-3 w-3" />
                {bi('解锁 / 改等级', 'Set Lv')}
              </Button>
              <Button
                size="xs"
                variant={chu3FavCharSet.has(modalCurrentValue) ? 'primary' : 'outline'}
                loading={chu3FavToggleMut.isPending}
                onClick={() =>
                  chu3FavToggleMut.mutate({
                    id: modalCurrentValue,
                    isFav: chu3FavCharSet.has(modalCurrentValue),
                  })
                }
              >
                <Heart
                  className={cn(
                    'h-3 w-3',
                    chu3FavCharSet.has(modalCurrentValue) ? 'fill-current' : '',
                  )}
                />
                {chu3FavCharSet.has(modalCurrentValue) ? bi('已收藏', 'Fav') : bi('收藏', 'Fav')}
              </Button>
            </div>
          </div>
        ) : null}

        {/* Option grid */}
        <div className="overflow-y-auto pr-1 min-h-0 flex-1">
          {modalPagedOptions.length === 0 ? (
            <EmptyState title={bi('没有匹配的收藏品', 'No matching collectibles')} />
          ) : (
            <div className={cn('grid gap-2', pickerGridClass(tileKind(game, modalLogicalField)))}>
              {modalPagedOptions.map((opt) => {
                const isSelected = opt.itemId === modalCurrentValue
                const ownedSet = ownedIdsByField.get(modalLogicalField)
                const isOwned =
                  Boolean(ownedSet?.has(opt.itemId)) || opt.itemId === 0 || opt.itemId === CHU3_MATE_NONE_ID || opt.itemId === CHU3_TROPHY_SUB_NONE_ID
                const img = resolveImage(modalLogicalField, opt.itemId)
                const isTrophy = game === 'chu3' && CHU3_TROPHY_FIELDS.has(modalLogicalField)
                const meta: Chu3CatalogItemMeta | undefined =
                  game === 'chu3' && isTrophy
                    ? chu3Catalog?.byKey.trophy?.[String(opt.itemId)]
                    : undefined

                return (
                  <button
                    key={opt.itemId}
                    type="button"
                    onClick={() => applySelection(opt.itemId)}
                    className={cn(
                      'group flex flex-col gap-1.5 rounded-lg border p-1.5 text-left transition-all cursor-pointer',
                      tileKind(game, modalLogicalField) === 'bar' && 'p-1',
                      isSelected
                        ? 'border-accent bg-accent/10 ring-1 ring-accent'
                        : 'border-border bg-surface hover:border-border-strong hover:bg-surface-subtle/60',
                    )}
                  >
                    {isTrophy ? (
                      <TrophyPlate
                        title={opt.name}
                        explain={meta?.explainText}
                        rareType={meta?.rareType}
                        compact
                      />
                    ) : img ? (
                      <div
                        className={cn(
                          'w-full overflow-hidden rounded-md border border-border/60 bg-surface-subtle flex items-center justify-center',
                          tileKind(game, modalLogicalField) === 'hero' && 'aspect-[3/4]',
                          tileKind(game, modalLogicalField) === 'portrait' && 'aspect-square',
                          tileKind(game, modalLogicalField) === 'wide' && 'aspect-[4/1]',
                          tileKind(game, modalLogicalField) === 'square' && 'aspect-square',
                        )}
                      >
                        <img loading="lazy" decoding="async"
                          src={img}
                          alt={opt.name}
                          className="h-full w-full object-contain group-hover:scale-[1.03] transition-transform"
                        />
                      </div>
                    ) : null}

                    <div className="min-w-0 w-full space-y-1">
                      <div className="text-xs font-medium text-fg truncate">{opt.name}</div>
                      <div className="flex items-center justify-between gap-1.5">
                        <span />
                        <div className="flex items-center gap-1">
                          {isSelected ? (
                            <Badge tone="accent">{bi('已装备', 'Equipped')}</Badge>
                          ) : (
                            <Badge tone={isOwned ? 'success' : 'neutral'}>
                              {isOwned ? bi('已拥有', 'Owned') : bi('未拥有', 'Unowned')}
                            </Badge>
                          )}
                        </div>
                      </div>
                    </div>
                  </button>
                )
              })}
            </div>
          )}
        </div>
      </Dialog>

      {/* ONGEKI Card Training Dialog */}
      <Dialog
        open={trainingModal != null}
        onClose={() => setTrainingModal(null)}
        title={
          trainingModal
            ? resolveName('cardId', trainingModal.cardId)
            : ''
        }
        size="md"
        footer={
          trainingModal ? (
            <>
              <Button variant="outline" size="sm" onClick={() => setTrainingModal(null)}>
                {t('common.cancel')}
              </Button>
              <Button
                variant="primary"
                size="sm"
                loading={on9CardTrainingMut.isPending}
                onClick={() => on9CardTrainingMut.mutate(trainingModal)}
              >
                <Save className="h-3.5 w-3.5" />
                {t('common.save')}
              </Button>
            </>
          ) : undefined
        }
      >
        {trainingModal ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={bi('当前等级', 'Level')}>
              <Input
                type="number"
                className="font-mono"
                value={trainingModal.level}
                onChange={(e) =>
                  setTrainingModal({ ...trainingModal, level: Number(e.target.value) || 1 })
                }
              />
            </Field>
            <Field label={bi('等级上限', 'Max Level')}>
              <Input
                type="number"
                className="font-mono"
                value={trainingModal.maxLevel}
                onChange={(e) =>
                  setTrainingModal({ ...trainingModal, maxLevel: Number(e.target.value) || 70 })
                }
              />
            </Field>
            <Field label="EXP">
              <Input
                type="number"
                className="font-mono"
                value={trainingModal.exp}
                onChange={(e) =>
                  setTrainingModal({ ...trainingModal, exp: Number(e.target.value) || 0 })
                }
              />
            </Field>
            <Field label={bi('突破次数 (Digital Stock)', 'Digital Stock')}>
              <Input
                type="number"
                className="font-mono"
                value={trainingModal.digitalStock}
                onChange={(e) =>
                  setTrainingModal({ ...trainingModal, digitalStock: Number(e.target.value) || 0 })
                }
              />
            </Field>
            <Field label="Skill ID" className="sm:col-span-2">
              <Input
                type="number"
                className="font-mono"
                value={trainingModal.skillId}
                onChange={(e) =>
                  setTrainingModal({ ...trainingModal, skillId: Number(e.target.value) || 1 })
                }
              />
            </Field>
            <label className="flex items-center gap-2 text-xs text-fg cursor-pointer">
              <Switch
                checked={trainingModal.kaika === 1}
                onCheckedChange={(c) =>
                  setTrainingModal({ ...trainingModal, kaika: c ? 1 : 0 })
                }
              label={bi('解花 (Kaika)', 'Kaika')} />
              {bi('解花 (Kaika)', 'Kaika')}
            </label>
            <label className="flex items-center gap-2 text-xs text-fg cursor-pointer">
              <Switch
                checked={trainingModal.choKaika === 1}
                onCheckedChange={(c) =>
                  setTrainingModal({ ...trainingModal, choKaika: c ? 1 : 0, kaika: c ? 1 : trainingModal.kaika })
                }
              label={bi('超解花 (ChoKaika)', 'ChoKaika')} />
              {bi('超解花 (ChoKaika)', 'ChoKaika')}
            </label>
          </div>
        ) : null}
      </Dialog>
    </div>
  )
}

type TileKind = 'hero' | 'wide' | 'bar' | 'square' | 'portrait' | 'text'

/** How big the art actually is, so a trophy bar is not given a character's frame. */
function tileKind(game: CollectibleGame, field: string): TileKind {
  if (game === 'chu3') {
    if (field === 'characterId') return 'hero'
    if (field === 'nameplateId' || field === 'stageId') return 'wide'
    if (CHU3_TROPHY_FIELDS.has(field)) return 'bar'
    if (field === 'frameId' || field === 'mateId' || field === 'mapIconId' || field === 'voiceId') return 'portrait'
    return 'square'
  }
  if (game === 'mai2') {
    if (field === 'partnerId' || field === 'iconId') return 'hero'
    if (field === 'plateId' || field === 'frameId') return 'wide'
    if (field === 'titleId') return 'bar'
    return 'square'
  }
  if (field === 'cardId' || field === 'characterId') return 'hero'
  if (field === 'nameplateId') return 'wide'
  if (field === 'trophyId') return 'bar'
  return 'text'
}

function tileArea(game: CollectibleGame, field: string): string {
  if (game === 'chu3') {
    const map: Record<string, string> = {
      nameplateId: 'plate',
      characterId: 'chara',
      trophyId: 'trophy',
      trophyIdSub1: 'sub1',
      trophyIdSub2: 'sub2',
      frameId: 'frame',
      mapIconId: 'map',
      voiceId: 'voice',
      mateId: 'mate',
      avatarWear: 'wear',
      avatarHead: 'head',
      avatarFace: 'face',
      avatarSkin: 'skin',
      avatarItem: 'item',
      avatarFront: 'front',
      avatarBack: 'back',
      stageId: 'stage',
    }
    return map[field] ?? field
  }
  if (game === 'mai2') {
    const map: Record<string, string> = {
      iconId: 'icon',
      plateId: 'plate',
      titleId: 'title',
      frameId: 'frame',
      partnerId: 'partner',
    }
    return map[field] ?? field
  }
  const map: Record<string, string> = {
    cardId: 'card',
    characterId: 'chara',
    nameplateId: 'plate',
    trophyId: 'trophy',
    characterVoiceNo: 'pvoice',
    systemVoiceId: 'svoice',
  }
  return map[field] ?? field
}

function pickerGridClass(kind: TileKind): string {
  switch (kind) {
    case 'hero':
    case 'portrait':
      return 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4'
    case 'wide':
      return 'grid-cols-1 sm:grid-cols-2'
    case 'bar':
      return 'grid-cols-1 sm:grid-cols-2 xl:grid-cols-3'
    case 'square':
      return 'grid-cols-3 sm:grid-cols-4 lg:grid-cols-6'
    default:
      return 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
  }
}

function LoadoutGrid({
  game,
  fields,
  mergedUser,
  serverUser,
  draft,
  locale,
  bi,
  charLevelMap,
  resolveName,
  resolveImage,
  hasImageForField,
  chu3Catalog,
  onPick,
}: {
  game: CollectibleGame
  fields: readonly string[]
  mergedUser: Record<string, unknown>
  serverUser: Record<string, unknown>
  draft: Record<string, number>
  locale: 'zh' | 'en' | 'ja'
  bi: (zh: string, en: string, ja?: string) => string
  charLevelMap: Map<number, { level: number }>
  resolveName: (field: string, itemId: number) => string
  resolveImage: (field: string, itemId: number) => string | null
  hasImageForField: (field: string) => boolean
  chu3Catalog: Chu3CollectibleCatalog | null
  onPick: (field: string) => void
}) {
  const bentoRef = useRef<HTMLDivElement>(null)
  useStaggerReveal(bentoRef, ':scope > [data-area]', [game], { y: 8, stagger: 0.04 })
  return (
    <div ref={bentoRef} className={cn('loadout-bento', game === 'chu3' ? 'is-chu3' : game === 'mai2' ? 'is-mai2' : 'is-ongeki')}>
      {fields.map((field) => {
        const currentId = Number(mergedUser[field] ?? 0) || 0
        const serverId = Number(serverUser[field] ?? 0) || 0
        const isEdited = Object.prototype.hasOwnProperty.call(draft, field) && draft[field] !== serverId
        const name = resolveName(field, currentId)
        const img = resolveImage(field, currentId)
        const kind = tileKind(game, field)
        const isTrophy = game === 'chu3' && CHU3_TROPHY_FIELDS.has(field)
        const trophyMeta = isTrophy ? chu3Catalog?.byKey.trophy?.[String(currentId)] : undefined
        const charLv = field === 'characterId' && currentId > 0 ? charLevelMap.get(currentId)?.level : undefined
        const showImage = hasImageForField(field) && !isTrophy

        return (
          <Card
            key={field}
            padding="sm"
            data-area={tileArea(game, field)}
            style={{ ['--loadout-area' as string]: tileArea(game, field) }}
            className={cn(
              'relative flex min-w-0 flex-col gap-2 overflow-hidden',
              kind === 'bar' && 'gap-1.5 py-2',
              kind === 'square' && 'gap-1.5',
              kind === 'hero' && game === 'chu3' && 'lg:h-full',
              isEdited && 'border-accent bg-accent/5',
            )}
          >
            <div className="flex min-w-0 items-center gap-1.5">
              <span className="min-w-0 max-w-[46%] shrink truncate text-[11px] font-medium text-fg-muted">
                {getCollectibleFieldLabel(field, locale)}
              </span>
              {/* Trophies and text tiles already show the name in their body. */}
              {!isTrophy && kind !== 'text' ? (
                <span className="min-w-0 flex-1 truncate text-[11px] text-fg" title={name}>
                  {name}
                </span>
              ) : (
                <span className="min-w-0 flex-1" />
              )}
              <div className="flex shrink-0 items-center gap-1">
                {charLv != null ? (
                  <Badge tone="info" mono>
                    Lv.{charLv}
                  </Badge>
                ) : null}
                {isEdited ? <Badge tone="accent">{bi('已修改', 'Modified')}</Badge> : null}
                <Button size="xs" variant="outline" className="h-6 px-1.5" onClick={() => onPick(field)}>
                  {bi('更改', 'Change')}
                </Button>
              </div>
            </div>

            {isTrophy ? (
              <button
                type="button"
                onClick={() => onPick(field)}
                className="w-full cursor-pointer rounded-lg text-left transition-opacity hover:opacity-90"
              >
                <TrophyPlate
                  title={name}
                  explain={trophyMeta?.explainText}
                  rareType={trophyMeta?.rareType}
                  compact
                />
              </button>
            ) : showImage ? (
              <button
                type="button"
                onClick={() => onPick(field)}
                title={name}
                className={cn(
                  'flex w-full cursor-pointer items-center justify-center overflow-hidden rounded-lg border border-border/70 bg-surface-subtle/60 hover:border-border-strong',
                  kind === 'hero' && game === 'chu3' && 'min-h-52 lg:absolute lg:inset-x-3 lg:bottom-3 lg:top-11 lg:min-h-0 lg:w-auto',
                  kind === 'hero' && game !== 'chu3' && 'h-52',
                  kind === 'portrait' && 'h-24',
                  kind === 'wide' && (field === 'stageId' ? 'h-16' : 'h-14'),
                  kind === 'square' && 'h-16',
                )}
              >
                {img ? (
                  <img loading="lazy" decoding="async" src={img} alt={name} className="h-full max-h-full w-full object-contain" />
                ) : (
                  <span className="text-xs text-fg-subtle">{bi('未设置', 'None')}</span>
                )}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onPick(field)}
                className="flex h-9 w-full cursor-pointer items-center rounded-lg border border-border/70 bg-surface-subtle/50 px-2.5 text-left hover:border-border-strong"
              >
                <span className="truncate text-xs font-medium text-fg">{name}</span>
              </button>
            )}
          </Card>
        )
      })}
    </div>
  )
}
