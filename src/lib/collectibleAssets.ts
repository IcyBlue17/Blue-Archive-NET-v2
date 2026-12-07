import { apiStatic, getPortraitUrl } from '@/api/client'
import { ASSETS, DATA_HOST, IS_MOCK_DEMO, type GameId } from '@/lib/config'
import { avatarSvg, bannerSvg, coverSvg, trophyFrameSvg } from '@/mock/art'
import { JA_BY_EN } from '@/lib/i18n.ja'

export interface CollectibleOption {
  itemId: number
  name: string
}

export interface CollectibleSelectRow {
  field: string
  allItemsKey: string
  options: CollectibleOption[]
}

export interface UserItemRow {
  itemKind: number
  itemId: number
  stock?: number
}

// ── Shared CDN / Asset URL helper ───────────────────────────────────────────

function cleanBase(raw: string | undefined): string {
  const s = String(raw ?? '').trim()
  if (!s) return ''
  if (/^https?:\/\//i.test(s)) return s.replace(/\/+$/g, '')
  return `/${s.replace(/^\/+|\/+$/g, '')}`
}

function assetUrl(baseRaw: string | undefined, rel: string): string {
  const base = cleanBase(baseRaw)
  const cleanRel = rel.replace(/^\/+/, '')
  const path = base ? `${base}/${cleanRel}` : `/${cleanRel}`
  const imgHost = cleanBase(ASSETS.imageHost)
  if (imgHost && !/^https?:\/\//i.test(path)) {
    return `${imgHost}${path}`
  }
  return path
}

async function fetchJsonOr<T>(url: string, fallback: T): Promise<T> {
  try {
    return await apiStatic<T>(url)
  } catch {
    return fallback
  }
}

// ── Music jackets ───────────────────────────────────────────────────────────

/**
 * Candidate jacket URLs for a song, best first (the <img> walks the list on error).
 * Same paths as the old frontend: `d/{game}/music/00XXXX.png` under the game's asset
 * base (chu3 / mai2) or the data host (ongeki / wacca); mai2 also tries the
 * `musicJacket/UI_Jacket_XXXXXX.webp` asset pack.
 */
export function musicJacketUrls(game: GameId, musicId: number, title?: string): string[] {
  if (IS_MOCK_DEMO) return [coverSvg(musicId, title ?? `#${musicId}`, game.toUpperCase())]
  const id = Math.max(0, Math.floor(musicId))
  const sub = String(id).padStart(6, '0').substring(2)
  const rel = `d/${game}/music/00${sub}.png`
  const fromData = DATA_HOST ? `${DATA_HOST}/${rel}` : `/${rel}`
  const base = game === 'chu3' ? ASSETS.chu3Base : game === 'mai2' ? ASSETS.mai2Base : ''
  const urls: string[] = []
  // A configured asset pack wins; otherwise the data host (aquadx.net by default) serves
  // `/d/{game}/music/*.png` for every game.
  if (base || ASSETS.imageHost) urls.push(assetUrl(base, rel))
  urls.push(fromData)
  urls.push(`https://aquadx.net/${rel}`)
  if (game === 'mai2') {
    const jid = id % 10000
    if (jid > 0) urls.push(assetUrl(ASSETS.mai2Base, `musicJacket/UI_Jacket_${String(jid).padStart(6, '0')}.webp`))
  }
  return [...new Set(urls)]
}

// ── all-items.json fallback ─────────────────────────────────────────────────

type AllItemsMap = Record<string, Record<string, { name?: unknown; [k: string]: unknown }>>
const allItemsCache = new Map<GameId, Promise<AllItemsMap>>()

/** `/d/{game}/00/all-items.json` from the data host, fetched once per game. */
function loadAllItems(game: GameId): Promise<AllItemsMap> {
  let p = allItemsCache.get(game)
  if (!p) {
    p = fetchJsonOr<AllItemsMap>(`/d/${game}/00/all-items.json`, {})
    allItemsCache.set(game, p)
  }
  return p
}

function rowsFromAllItems<T extends { id: number; name: string }>(items: AllItemsMap, key: string): T[] {
  return Object.entries(items[key] ?? {})
    .map(([id, v]) => {
      const style = Number(v?.style)
      return {
        ...v,
        id: Number(id),
        name: String(v?.name ?? `#${id}`),
        ...(Number.isFinite(style) && v?.rareType === undefined ? { rareType: style } : {}),
      } as unknown as T
    })
    .filter((r) => Number.isFinite(r.id))
}

/** Replace empty asset-pack lists with the matching all-items.json section. */
async function fillFromAllItems<T extends { id: number; name: string }>(
  game: GameId,
  lists: Array<[T[], string]>,
): Promise<T[][]> {
  if (lists.every(([rows]) => rows.length > 0)) return lists.map(([rows]) => rows)
  const items = await loadAllItems(game)
  return lists.map(([rows, key]) => (rows.length > 0 ? rows : rowsFromAllItems<T>(items, key)))
}

// ═══════════════════════════════════════════════════════════════════════════════
// 1. CHUNITHM (chu3)
// ═══════════════════════════════════════════════════════════════════════════════

export const CHU3_APPEARANCE_FIELD_ORDER = [
  'nameplateId',
  'frameId',
  'characterId',
  'trophyId',
  'trophyIdSub1',
  'trophyIdSub2',
  'mapIconId',
  'voiceId',
  'avatarWear',
  'avatarHead',
  'avatarFace',
  'avatarSkin',
  'avatarItem',
  'avatarFront',
  'avatarBack',
  'stageId',
  'mateId',
] as const

export type Chu3AppearanceField = (typeof CHU3_APPEARANCE_FIELD_ORDER)[number]

export const CHU3_MATE_NONE_ID = 99999
export const CHU3_TROPHY_FIELDS = new Set<string>(['trophyId', 'trophyIdSub1', 'trophyIdSub2'])
/**
 * The game's "no sub trophy" value. 0 is a real trophy id (NEW COMER), so writing 0
 * into a sub slot makes the cabinet show NEW COMER and reshuffle the slots.
 */
export const CHU3_TROPHY_SUB_NONE_ID = -1
export const CHU3_TROPHY_SUB_FIELDS = new Set<string>(['trophyIdSub1', 'trophyIdSub2'])

export const CHU3_FIELD_ALL_ITEMS_KEY: Record<Chu3AppearanceField, string> = {
  nameplateId: 'namePlate',
  frameId: 'frame',
  characterId: 'chara',
  trophyId: 'trophy',
  trophyIdSub1: 'trophy',
  trophyIdSub2: 'trophy',
  mapIconId: 'mapIcon',
  voiceId: 'systemVoice',
  avatarWear: 'avatarAccessory',
  avatarHead: 'avatarAccessory',
  avatarFace: 'avatarAccessory',
  avatarSkin: 'avatarAccessory',
  avatarItem: 'avatarAccessory',
  avatarFront: 'avatarAccessory',
  avatarBack: 'avatarAccessory',
  stageId: 'stage',
  mateId: 'mate',
}

const CHU3_IKINDS: Record<string, number> = {
  namePlate: 1,
  frame: 2,
  trophy: 3,
  trophySub1: 4,
  trophySub2: 5,
  mapIcon: 8,
  systemVoice: 9,
  avatarAccessory: 11,
  stage: 13,
}

const CHU3_AVATAR_KINDS = ['Wear', 'Head', 'Face', 'Skin', 'Item', 'Front', 'Back'] as const
const CHU3_AVATAR_CATEGORY: Record<string, number> = {
  avatarWear: 1,
  avatarHead: 2,
  avatarFace: 3,
  avatarSkin: 4,
  avatarItem: 5,
  avatarFront: 6,
  avatarBack: 7,
}

export interface Chu3CatalogItemMeta {
  id: number
  name: string
  category?: number
  rareType?: number
  imageFile?: string | null
  imagePath?: string | null
  worksName?: string
  illustratorName?: string
  charaName?: string
  systemVoiceId?: number | string
  version?: string
  netOpenName?: string
  explainText?: string
  rankRewards?: Array<{ index?: number; rewardSkillSeedName?: string }>
  rewards?: Array<{ level?: number; itemName?: string }>
}

export interface Chu3CollectibleCatalog {
  nameplate: Chu3CatalogItemMeta[]
  frame: Chu3CatalogItemMeta[]
  character: Chu3CatalogItemMeta[]
  trophy: Chu3CatalogItemMeta[]
  mapicon: Chu3CatalogItemMeta[]
  sysvoice: Chu3CatalogItemMeta[]
  avatar_icon: Chu3CatalogItemMeta[]
  mate: Chu3CatalogItemMeta[]
  stage: Chu3CatalogItemMeta[]
  byKey: Record<string, Record<string, Chu3CatalogItemMeta>>
}

const MOCK_CHU3_CATALOG: Chu3CollectibleCatalog = (() => {
  const nameplate: Chu3CatalogItemMeta[] = [
    { id: 101, name: 'Schale Blue Archive Plate' },
    { id: 102, name: 'CHUNITHM VERSE Rainbow' },
    { id: 103, name: 'Abydos Sunset Plate' },
    { id: 104, name: 'Millennium Cyber Grid' },
    { id: 105, name: 'Trinity Starlight Plate' },
    { id: 106, name: 'Gehenna Crimson Plate' },
    { id: 107, name: 'Sanctum Tower Horizon' },
    { id: 108, name: 'LUMINOUS PLUS Platinum' },
    { id: 109, name: 'Kivotos Summer Memories' },
    { id: 110, name: 'Penguin Mascot Parade' },
  ]
  const frame: Chu3CatalogItemMeta[] = [
    { id: 1, name: 'Default Frame' },
    { id: 201, name: 'Kivotos Halo Frame' },
    { id: 202, name: 'Luminous Star Frame' },
    { id: 203, name: 'Abydos Desert Gold' },
    { id: 204, name: 'Millennium Circuit Frame' },
    { id: 205, name: 'VERSE Prism Border' },
  ]
  const character: Chu3CatalogItemMeta[] = [
    { id: 101, name: 'Arona', worksName: 'Blue Archive', illustratorName: 'Hwansang', rankRewards: [{ index: 15, rewardSkillSeedName: 'GUARD BOOST' }, { index: 50, rewardSkillSeedName: 'OVER POWER +5%' }] },
    { id: 102, name: 'Plana', worksName: 'Blue Archive', illustratorName: 'DoReMi', rankRewards: [{ index: 25, rewardSkillSeedName: 'JUDGEMENT +2' }] },
    { id: 103, name: 'Takanashi Hoshino', worksName: 'Blue Archive', illustratorName: '9ml' },
    { id: 104, name: 'Sunaookami Shiroko', worksName: 'Blue Archive', illustratorName: 'Hwansang' },
    { id: 105, name: 'Sorasaki Hina', worksName: 'Blue Archive', illustratorName: 'DoReMi' },
    { id: 106, name: 'Misono Mika', worksName: 'Blue Archive', illustratorName: 'YutokaMizu' },
    { id: 107, name: 'Tendou Alice', worksName: 'Blue Archive', illustratorName: 'DoReMi' },
    { id: 108, name: 'Chunithm Penguin', worksName: 'CHUNITHM', illustratorName: 'SEGA' },
    { id: 109, name: 'Mishima Haruna', worksName: 'CHUNITHM', illustratorName: 'SEGA' },
    { id: 110, name: 'Hakozaki Seria', worksName: 'CHUNITHM', illustratorName: 'SEGA' },
    { id: 111, name: 'Gekochu', worksName: 'CHUNITHM', illustratorName: 'SEGA' },
    { id: 112, name: 'Teno Alice (VERSE)', worksName: 'CHUNITHM', illustratorName: 'SEGA' },
    { id: 113, name: 'Hayase Yuuka', worksName: 'Blue Archive', illustratorName: 'Hwansang' },
    { id: 114, name: 'Kurosaki Koyuki', worksName: 'Blue Archive', illustratorName: 'DoReMi' },
  ]
  const trophy: Chu3CatalogItemMeta[] = [
    { id: 101, name: 'Schale Sensei', rareType: 7, explainText: 'Awarded to Schale Sensei on SorutoDX.' },
    { id: 102, name: 'ALL JUSTICE MASTER', rareType: 14, explainText: 'Achieve ALL JUSTICE on MASTER difficulty.' },
    { id: 103, name: 'KING of Kivotos', rareType: 5, explainText: 'Clear 100 tracks across Kivotos Arcades.' },
    { id: 104, name: 'CHUNITHM VERSE Conqueror', rareType: 3, explainText: 'Reach Rating 16.50 in VERSE.' },
    { id: 105, name: 'Unwelcome School [SSS+]', rareType: 6, explainText: 'Score 1,009,000+ on Unwelcome School (MASTER).' },
    { id: 106, name: 'Constant Moderato', rareType: 2, explainText: 'Clear Constant Moderato without missing a beat.' },
    { id: 107, name: 'Endymion Survivor', rareType: 13, explainText: 'Clear Endymion (MASTER) with Hard Gauge.' },
    { id: 108, name: 'Bronze Challenger', rareType: 1, explainText: 'Complete Beginner Course.' },
    { id: 109, name: 'Silver Contender', rareType: 2, explainText: 'Complete Intermediate Course.' },
    { id: 110, name: 'SEGA Official Staff', rareType: 9, explainText: 'Special Tournament Title.' },
  ]
  const mapicon: Chu3CatalogItemMeta[] = [
    { id: 101, name: 'Arona Chibi' },
    { id: 102, name: 'Peroro-sama' },
    { id: 103, name: 'Chunithm Penguin' },
    { id: 104, name: 'Plana Chibi' },
    { id: 105, name: 'Shiroko Drone' },
  ]
  const sysvoice: Chu3CatalogItemMeta[] = [
    { id: 1, name: 'Default System Voice' },
    { id: 101, name: 'Arona (Schale Navi)' },
    { id: 102, name: 'Plana (Shittim Chest)' },
    { id: 103, name: 'Hoshino (Lazy Afternoon)' },
  ]
  const avatar_icon: Chu3CatalogItemMeta[] = [
    { id: 100101, name: 'Schale Uniform', category: 1 },
    { id: 100102, name: 'Abydos Cardigan', category: 1 },
    { id: 100103, name: 'Millennium Jacket', category: 1 },
    { id: 200201, name: 'Blue Halo', category: 2 },
    { id: 200202, name: 'Star Hairpin', category: 2 },
    { id: 200203, name: 'Penguin Cap', category: 2 },
    { id: 300301, name: 'Bright Smile', category: 3 },
    { id: 300302, name: 'Cool Sunglasses', category: 3 },
    { id: 400401, name: 'Classic Penguin Skin', category: 4 },
    { id: 400402, name: 'Snow White Skin', category: 4 },
    { id: 500501, name: 'Shittim Chest Tablet', category: 5 },
    { id: 500502, name: 'Electric Guitar', category: 5 },
    { id: 600601, name: 'Sparkle Aura', category: 6 },
    { id: 600602, name: 'Prism Petals', category: 6 },
    { id: 700701, name: 'Angel Wings', category: 7 },
    { id: 700702, name: 'Cyber Halo Rings', category: 7 },
  ]
  const mate: Chu3CatalogItemMeta[] = [
    { id: 101, name: 'Arona Mate', charaName: 'Arona', systemVoiceId: 'Arona', version: '2.50', rewards: [{ level: 5, itemName: 'Arona Map Icon' }, { level: 10, itemName: 'Schale Trophy' }] },
    { id: 102, name: 'Plana Mate', charaName: 'Plana', systemVoiceId: 'Plana', version: '2.50', rewards: [{ level: 5, itemName: 'Plana Map Icon' }] },
    { id: 103, name: 'Peroro Mate', charaName: 'Peroro-sama', systemVoiceId: 'Default', version: '2.50' },
    { id: CHU3_MATE_NONE_ID, name: 'None' },
  ]
  const stage: Chu3CatalogItemMeta[] = [
    { id: 1, name: 'Schale Office Stage' },
    { id: 2, name: 'Sanctum Tower Stage' },
    { id: 3, name: 'Abydos Desert Dusk' },
    { id: 4, name: 'VERSE Starlight Arena' },
    { id: 99999, name: 'None' },
  ]

  const toMap = (rows: Chu3CatalogItemMeta[]) => Object.fromEntries(rows.map((r) => [String(r.id), r]))
  return {
    nameplate,
    frame,
    character,
    trophy,
    mapicon,
    sysvoice,
    avatar_icon,
    mate,
    stage,
    byKey: {
      namePlate: toMap(nameplate),
      frame: toMap(frame),
      chara: toMap(character),
      trophy: toMap(trophy),
      mapIcon: toMap(mapicon),
      systemVoice: toMap(sysvoice),
      avatarAccessory: toMap(avatar_icon),
      mate: toMap(mate),
      stage: toMap(stage),
    },
  }
})()

export async function loadChu3CollectibleCatalog(): Promise<Chu3CollectibleCatalog> {
  if (IS_MOCK_DEMO) return MOCK_CHU3_CATALOG
  const base = ASSETS.chu3Base
  const [nameplate0, frame0, character0, trophy0, mapicon0, sysvoice0, avatar_icon, mate, stageRaw0] = await Promise.all([
    fetchJsonOr<Chu3CatalogItemMeta[]>(assetUrl(base, 'nameplate.json'), []),
    fetchJsonOr<Chu3CatalogItemMeta[]>(assetUrl(base, 'frame.json'), []),
    fetchJsonOr<Chu3CatalogItemMeta[]>(assetUrl(base, 'character.json'), []),
    fetchJsonOr<Chu3CatalogItemMeta[]>(assetUrl(base, 'trophy.json'), []),
    fetchJsonOr<Chu3CatalogItemMeta[]>(assetUrl(base, 'mapicon.json'), []),
    fetchJsonOr<Chu3CatalogItemMeta[]>(assetUrl(base, 'sysvoice.json'), []),
    fetchJsonOr<Chu3CatalogItemMeta[]>(assetUrl(base, 'avatar_icon.json'), []),
    fetchJsonOr<Chu3CatalogItemMeta[]>(assetUrl(base, 'mate.json'), []),
    fetchJsonOr<Array<Chu3CatalogItemMeta & { stageId?: number }>>(assetUrl(base, 'stage.json'), []),
  ])
  // No asset pack (or a partial one): take names from the data host's all-items.json.
  const [nameplate, frame, character, trophy, mapicon, sysvoice, stageRaw] = await fillFromAllItems<
    Chu3CatalogItemMeta & { stageId?: number }
  >('chu3', [
    [nameplate0, 'namePlate'],
    [frame0, 'frame'],
    [character0, 'chara'],
    [trophy0, 'trophy'],
    [mapicon0, 'mapIcon'],
    [sysvoice0, 'systemVoice'],
    [stageRaw0, 'stage'],
  ])
  const [avatarRows, mateRows] = await fillFromAllItems<Chu3CatalogItemMeta>('chu3', [
    [avatar_icon, 'avatarAccessory'],
    [mate, 'mate'],
  ])
  const stage = stageRaw
    .map((s) => ({ ...s, id: Number(s.stageId ?? s.id ?? 0) }))
    .filter((s) => Number.isFinite(s.id) && s.id > 0)
  const toMap = (rows: Chu3CatalogItemMeta[]) => Object.fromEntries(rows.map((r) => [String(r.id), r]))
  return {
    nameplate,
    frame,
    character,
    trophy,
    mapicon,
    sysvoice,
    avatar_icon: avatarRows,
    mate: mateRows,
    stage,
    byKey: {
      namePlate: toMap(nameplate),
      frame: toMap(frame),
      chara: toMap(character),
      trophy: toMap(trophy),
      mapIcon: toMap(mapicon),
      systemVoice: toMap(sysvoice),
      avatarAccessory: toMap(avatarRows),
      mate: toMap(mateRows),
      stage: toMap(stage),
    },
  }
}

export function resolveChu3ItemName(
  field: string,
  itemId: number,
  catalog: Chu3CollectibleCatalog | null,
  noneLabel = '—',
): string {
  if (itemId < 0) return noneLabel
  // Trophy 0 is NEW COMER, not "none": show it as the trophy the game will display.
  if (itemId === 0 && field !== 'characterId' && !CHU3_TROPHY_FIELDS.has(field)) return noneLabel
  if (field === 'mateId' && itemId === CHU3_MATE_NONE_ID) return noneLabel
  if (field === 'stageId' && itemId === 99999) return noneLabel
  const key = CHU3_FIELD_ALL_ITEMS_KEY[field as Chu3AppearanceField]
  return catalog?.byKey[key]?.[String(itemId)]?.name || `#${itemId}`
}

export function chu3TrophyFrameUrl(rareType?: number): string {
  const n = Math.min(Math.max(Math.floor(rareType ?? 0), 0), 14)
  if (IS_MOCK_DEMO) return trophyFrameSvg(n)
  return assetUrl(ASSETS.chu3Base, `trophyFrame/${n}.png`)
}

export function chu3CollectibleHasImage(field: string): boolean {
  return !CHU3_TROPHY_FIELDS.has(field)
}

export function chu3IsWidePreview(field: string): boolean {
  return field === 'nameplateId' || field === 'stageId' || CHU3_TROPHY_FIELDS.has(field)
}

export function chu3CollectibleImageUrl(
  field: string,
  itemId: number,
  catalog: Chu3CollectibleCatalog | null,
): string | null {
  if (itemId < 0) return null
  if (itemId === 0 && field !== 'characterId') return null
  if (field === 'mateId' && itemId === CHU3_MATE_NONE_ID) return null
  if (field === 'stageId' && itemId === 99999) return null
  if (CHU3_TROPHY_FIELDS.has(field)) return null

  if (IS_MOCK_DEMO) {
    const label = resolveChu3ItemName(field, itemId, catalog)
    if (field === 'nameplateId' || field === 'frameId' || field === 'stageId') {
      return bannerSvg(itemId + field.length * 7, label, `#${itemId}`)
    }
    return avatarSvg(itemId + field.length * 11, label.replace(/[^a-zA-Z0-9\u4e00-\u9fa5]/g, '') || String(itemId))
  }

  const base = ASSETS.chu3Base
  const pad8 = (n: number) => String(Math.max(0, Math.floor(n))).padStart(8, '0')
  const pad6 = (n: number) => String(Math.max(0, Math.floor(n))).padStart(6, '0')

  if (field === 'characterId') {
    const pre = String(Math.max(0, Math.floor(itemId / 10))).padStart(4, '0')
    const suf = String(Math.max(0, Math.floor(itemId % 10))).padStart(2, '0')
    return assetUrl(base, `chara/CHU_UI_Character_${pre}_${suf}_00.webp`)
  }
  if (field === 'stageId') {
    const meta = catalog?.byKey.stage?.[String(itemId)]
    const p = String(meta?.imagePath ?? meta?.imageFile ?? '').trim()
    if (p) return /^https?:\/\//i.test(p) ? p : assetUrl(base, p.includes('/') ? p : `stage/${p}`)
    return assetUrl(base, `stage/CHU_UI_Stage_${pad8(itemId)}.webp`)
  }
  if (field === 'frameId' || field === 'mateId') {
    const dir = field === 'frameId' ? 'frame' : 'mate'
    const meta = catalog?.byKey[dir]?.[String(itemId)]
    const p = String(meta?.imagePath ?? meta?.imageFile ?? '').trim()
    if (p) return /^https?:\/\//i.test(p) ? p : assetUrl(base, p.includes('/') ? p : `${dir}/${p}`)
  }

  const map: Record<string, string> = {
    nameplateId: `namePlate/CHU_UI_NamePlate_${pad8(itemId)}.webp`,
    frameId: `frame/CHU_UI_Frame_${pad8(itemId)}.webp`,
    mapIconId: `mapIcon/CHU_UI_MapIcon_${pad8(itemId)}.webp`,
    voiceId: `systemVoice/CHU_UI_SystemVoice_${pad8(itemId)}.webp`,
    mateId: `mate/CHU_UI_Mate_${pad6(itemId)}.webp`,
  }
  if (map[field]) return assetUrl(base, map[field])
  return assetUrl(base, `avatar/CHU_UI_Avatar_Icon_${pad8(itemId)}.webp`)
}

export function buildChu3OwnedRows(
  userItems: UserItemRow[],
  ownedCharIds: number[],
  mateRows: Array<{ mateId: number }>,
  user: Record<string, unknown>,
  catalog: Chu3CollectibleCatalog | null,
): CollectibleSelectRow[] {
  const byField = new Map<string, number[]>()

  for (const [entryKey, iKind] of Object.entries(CHU3_IKINDS)) {
    if (entryKey === 'avatarAccessory') {
      for (let i = 0; i < CHU3_AVATAR_KINDS.length; i++) {
        const f = `avatar${CHU3_AVATAR_KINDS[i]}`
        const ids = userItems
          .filter((x) => x.itemKind === iKind && Math.floor(x.itemId / 100000) % 10 === i + 1)
          .map((x) => x.itemId)
        byField.set(f, ids)
      }
      continue
    }
    let f = `${entryKey}Id`
    if (entryKey.slice(6, 9) === 'Sub') f = `trophyIdSub${entryKey.slice(9, 10)}`
    if (f === 'namePlateId') f = 'nameplateId'
    if (f === 'systemVoiceId') f = 'voiceId'
    const ids = userItems
      .filter((x) => x.itemKind === iKind || (entryKey.startsWith('trophy') && x.itemKind === 3))
      .map((x) => x.itemId)
    byField.set(f, ids)
  }

  byField.set('characterId', [...ownedCharIds])
  byField.set('mateId', [...mateRows.map((m) => m.mateId), CHU3_MATE_NONE_ID])
  for (const f of CHU3_TROPHY_SUB_FIELDS) byField.set(f, [...(byField.get(f) ?? []), CHU3_TROPHY_SUB_NONE_ID])

  return CHU3_APPEARANCE_FIELD_ORDER.map((f) => {
    const cur = Number(user[f] ?? 0) || 0
    const set = new Set((byField.get(f) ?? []).filter((n) => Number.isFinite(n)))
    if (cur > 0 || (cur === 0 && CHU3_TROPHY_FIELDS.has(f))) set.add(cur)
    const options = [...set]
      .sort((a, b) => a - b)
      .map((itemId) => ({ itemId, name: resolveChu3ItemName(f, itemId, catalog) }))
    return { field: f, allItemsKey: CHU3_FIELD_ALL_ITEMS_KEY[f], options }
  })
}

export function buildChu3CatalogOptions(field: string, catalog: Chu3CollectibleCatalog): CollectibleOption[] {
  switch (field) {
    case 'nameplateId':
      return catalog.nameplate.map((e) => ({ itemId: e.id, name: e.name }))
    case 'frameId':
      return catalog.frame.map((e) => ({ itemId: e.id, name: e.name }))
    case 'characterId':
      return catalog.character.map((e) => ({ itemId: e.id, name: e.name }))
    case 'trophyId':
    case 'trophyIdSub1':
    case 'trophyIdSub2':
      return catalog.trophy.map((e) => ({ itemId: e.id, name: e.name }))
    case 'mapIconId':
      return catalog.mapicon.map((e) => ({ itemId: e.id, name: e.name }))
    case 'voiceId':
      return catalog.sysvoice.map((e) => ({ itemId: e.id, name: e.name }))
    case 'stageId':
      return catalog.stage.map((e) => ({ itemId: e.id, name: e.name }))
    case 'mateId':
      return catalog.mate.map((e) => ({ itemId: e.id, name: e.name }))
    default: {
      const cat = CHU3_AVATAR_CATEGORY[field]
      if (!cat) return []
      return catalog.avatar_icon.filter((e) => e.category === cat).map((e) => ({ itemId: e.id, name: e.name }))
    }
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// 2. maimai DX (mai2)
// ═══════════════════════════════════════════════════════════════════════════════

export const MAI2_APPEARANCE_FIELD_ORDER = [
  'iconId',
  'plateId',
  'titleId',
  'frameId',
  'partnerId',
  'charaSlot',
] as const

export type Mai2AppearanceField = (typeof MAI2_APPEARANCE_FIELD_ORDER)[number]
export const MAI2_MODAL_FIELDS = ['iconId', 'plateId', 'titleId', 'frameId', 'partnerId'] as const

export const MAI2_FIELD_ALL_ITEMS_KEY: Record<Mai2AppearanceField, string> = {
  iconId: 'icon',
  plateId: 'plate',
  titleId: 'title',
  frameId: 'frame',
  partnerId: 'partner',
  charaSlot: 'chara',
}

export const MAI2_IKINDS = {
  plate: 1,
  title: 2,
  icon: 3,
  chara: 9,
  partner: 10,
  frame: 11,
} as const

export interface Mai2CatalogItemMeta {
  id: number
  name: string
  rareType?: string
}

export interface Mai2CollectibleCatalog {
  icon: Mai2CatalogItemMeta[]
  plate: Mai2CatalogItemMeta[]
  title: Mai2CatalogItemMeta[]
  frame: Mai2CatalogItemMeta[]
  chara: Mai2CatalogItemMeta[]
  partner: Mai2CatalogItemMeta[]
  byKey: Record<string, Record<string, Mai2CatalogItemMeta>>
}

const MOCK_MAI2_CATALOG: Mai2CollectibleCatalog = (() => {
  const icon: Mai2CatalogItemMeta[] = [
    { id: 1, name: 'Milk (Default)' },
    { id: 10, name: 'Uploaded Cabinet Portrait (Icon 10)' },
    { id: 101, name: 'Arona Halo Icon' },
    { id: 102, name: 'Plana Star Icon' },
    { id: 103, name: 'Hoshino Sleepy Icon' },
    { id: 104, name: 'Shiroko Cycling Icon' },
    { id: 105, name: 'Derakkuma PRiSM' },
    { id: 106, name: 'Otohime Festival' },
    { id: 107, name: 'Ras DX' },
    { id: 108, name: 'Chiffon Cake' },
  ]
  const plate: Mai2CatalogItemMeta[] = [
    { id: 1, name: 'maimai DX PRiSM Plate' },
    { id: 201, name: 'Schale Sky Plate' },
    { id: 202, name: '神 (AP Plate · PRiSM)' },
    { id: 203, name: '極 (FC Plate · BUDDiES)' },
    { id: 204, name: '舞舞 (FDX Plate)' },
    { id: 205, name: '霸者 (Clear Plate)' },
    { id: 206, name: 'Millennium Cyber Plate' },
  ]
  const title: Mai2CatalogItemMeta[] = [
    { id: 1, name: 'Welcome to maimai DX!', rareType: 'Normal' },
    { id: 301, name: 'Schale Rhythm Sensei', rareType: 'Rainbow' },
    { id: 302, name: 'PANDORA PARADOXXX [AP]', rareType: 'Gold' },
    { id: 303, name: '15000 Rainbow Rating', rareType: 'Rainbow' },
    { id: 304, name: 'LEGEND Class Contender', rareType: 'Gold' },
    { id: 305, name: 'PRiSM PLUS Traveler', rareType: 'Silver' },
    { id: 306, name: 'Sync Master', rareType: 'Bronze' },
  ]
  const frame: Mai2CatalogItemMeta[] = [
    { id: 1, name: 'PRiSM Horizon Frame' },
    { id: 401, name: 'Blue Archive Classroom' },
    { id: 402, name: 'Shibuya Neon Frame' },
    { id: 403, name: 'Black & White Minimal' },
    { id: 404, name: 'Abydos Sunset Frame' },
  ]
  const chara: Mai2CatalogItemMeta[] = [
    { id: 101, name: 'Milk' },
    { id: 102, name: 'Shama' },
    { id: 103, name: 'Otohime' },
    { id: 104, name: 'Ras' },
    { id: 105, name: 'Chiffon' },
    { id: 106, name: 'Salt' },
    { id: 107, name: 'Arona (Collab)' },
    { id: 108, name: 'Plana (Collab)' },
    { id: 109, name: 'Acid' },
    { id: 110, name: 'Nora' },
  ]
  const partner: Mai2CatalogItemMeta[] = [
    { id: 17, name: 'Milk (Partner)' },
    { id: 18, name: 'Shama (Partner)' },
    { id: 19, name: 'Otohime (Partner)' },
    { id: 20, name: 'Ras (Partner)' },
    { id: 21, name: 'Arona (Partner)' },
  ]
  const toMap = (rows: Mai2CatalogItemMeta[]) => Object.fromEntries(rows.map((r) => [String(r.id), r]))
  return {
    icon,
    plate,
    title,
    frame,
    chara,
    partner,
    byKey: {
      icon: toMap(icon),
      plate: toMap(plate),
      title: toMap(title),
      frame: toMap(frame),
      chara: toMap(chara),
      partner: toMap(partner),
    },
  }
})()

export async function loadMai2CollectibleCatalog(): Promise<Mai2CollectibleCatalog> {
  if (IS_MOCK_DEMO) return MOCK_MAI2_CATALOG
  const base = ASSETS.mai2Base
  const [plate0, title0, icon0, frame0, chara0, partner0] = await Promise.all([
    fetchJsonOr<Mai2CatalogItemMeta[]>(assetUrl(base, 'plate.json'), []),
    fetchJsonOr<Mai2CatalogItemMeta[]>(assetUrl(base, 'title.json'), []),
    fetchJsonOr<Mai2CatalogItemMeta[]>(assetUrl(base, 'icon.json'), []),
    fetchJsonOr<Mai2CatalogItemMeta[]>(assetUrl(base, 'frame.json'), []),
    fetchJsonOr<Mai2CatalogItemMeta[]>(assetUrl(base, 'chara.json'), []),
    fetchJsonOr<Mai2CatalogItemMeta[]>(assetUrl(base, 'partner.json'), []),
  ])
  const [plate, title, icon, frame, chara, partner] = await fillFromAllItems<Mai2CatalogItemMeta>('mai2', [
    [plate0, 'plate'],
    [title0, 'title'],
    [icon0, 'icon'],
    [frame0, 'frame'],
    [chara0, 'chara'],
    [partner0, 'partner'],
  ])
  const toMap = (rows: Mai2CatalogItemMeta[]) => Object.fromEntries(rows.map((r) => [String(r.id), r]))
  return {
    icon,
    plate,
    title,
    frame,
    chara,
    partner,
    byKey: {
      icon: toMap(icon),
      plate: toMap(plate),
      title: toMap(title),
      frame: toMap(frame),
      chara: toMap(chara),
      partner: toMap(partner),
    },
  }
}

export function resolveMai2ItemName(field: string, itemId: number, catalog: Mai2CollectibleCatalog | null): string {
  if (itemId <= 0) return '—'
  const key = MAI2_FIELD_ALL_ITEMS_KEY[field as Mai2AppearanceField]
  return catalog?.byKey[key]?.[String(itemId)]?.name || `#${itemId}`
}

export function mai2CollectibleHasImage(field: string): boolean {
  return field !== 'titleId'
}

export function mai2IsWidePreview(field: string): boolean {
  return field === 'plateId' || field === 'frameId'
}

export function mai2CollectibleImageUrl(
  field: string,
  itemId: number,
  catalog: Mai2CollectibleCatalog | null,
  portraitStatus?: { hasPortrait?: boolean; updatedAtMs?: number },
): string | null {
  if (itemId <= 0 || field === 'titleId') return null
  if (field === 'iconId' && itemId === 10 && portraitStatus?.hasPortrait) {
    return getPortraitUrl(portraitStatus.updatedAtMs)
  }
  if (IS_MOCK_DEMO) {
    const label = resolveMai2ItemName(field, itemId, catalog)
    if (field === 'plateId' || field === 'frameId') {
      return bannerSvg(itemId + field.length * 9, label, `#${itemId}`)
    }
    return avatarSvg(itemId + field.length * 13, label.replace(/[^a-zA-Z0-9\u4e00-\u9fa5]/g, '') || String(itemId))
  }
  const base = ASSETS.mai2Base
  const pad6 = String(Math.max(0, Math.floor(itemId))).padStart(6, '0')
  switch (field) {
    case 'plateId':
      return assetUrl(base, `nameplate/UI_Plate_${pad6}.webp`)
    case 'iconId':
      return assetUrl(base, `icon/UI_Icon_${pad6}.webp`)
    case 'frameId':
      return assetUrl(base, `frame/UI_Frame_${pad6}.webp`)
    case 'characterId':
    case 'charaSlot':
      return assetUrl(base, `chara/UI_Chara_${pad6}.webp`)
    case 'partnerId':
      return assetUrl(base, `partner/UI_Partner_${pad6}.webp`)
    default:
      return null
  }
}

export function parseMai2CharaSlots(v: unknown): number[] {
  if (Array.isArray(v)) return v.map((x) => Number(x) || 0).slice(0, 5)
  if (typeof v === 'string' && v) return v.split(',').map((x) => parseInt(x, 10) || 0).slice(0, 5)
  return [0, 0, 0, 0, 0]
}

export function buildMai2OwnedRows(
  userItems: UserItemRow[],
  ownedCharIds: number[],
  ownedPartnerIds: number[],
  user: Record<string, unknown>,
  catalog: Mai2CollectibleCatalog | null,
): CollectibleSelectRow[] {
  const ofKind = (kind: number) => userItems.filter((x) => x.itemKind === kind).map((x) => x.itemId)
  const buildIdRow = (field: Mai2AppearanceField, ids: number[]): CollectibleSelectRow => {
    const cur = Number(user[field] ?? 0) || 0
    const set = new Set(ids.filter((n) => Number.isFinite(n) && n > 0))
    if (cur > 0) set.add(cur)
    return {
      field,
      allItemsKey: MAI2_FIELD_ALL_ITEMS_KEY[field],
      options: [...set]
        .sort((a, b) => a - b)
        .map((itemId) => ({ itemId, name: resolveMai2ItemName(field, itemId, catalog) })),
    }
  }

  const slotIds = parseMai2CharaSlots(user.charaSlot)
  const charaSet = new Set([...ownedCharIds, ...ofKind(MAI2_IKINDS.chara), ...slotIds].filter((n) => n > 0))

  return [
    buildIdRow('iconId', ofKind(MAI2_IKINDS.icon)),
    buildIdRow('plateId', ofKind(MAI2_IKINDS.plate)),
    buildIdRow('titleId', ofKind(MAI2_IKINDS.title)),
    buildIdRow('frameId', ofKind(MAI2_IKINDS.frame)),
    buildIdRow('partnerId', ownedPartnerIds),
    {
      field: 'charaSlot',
      allItemsKey: 'chara',
      options: [...charaSet]
        .sort((a, b) => a - b)
        .map((itemId) => ({ itemId, name: resolveMai2ItemName('charaSlot', itemId, catalog) })),
    },
  ]
}

export function buildMai2CatalogOptions(field: string, catalog: Mai2CollectibleCatalog): CollectibleOption[] {
  switch (field) {
    case 'iconId':
      return catalog.icon.map((e) => ({ itemId: e.id, name: e.name }))
    case 'plateId':
      return catalog.plate.map((e) => ({ itemId: e.id, name: e.name }))
    case 'titleId':
      return catalog.title.map((e) => ({ itemId: e.id, name: e.name }))
    case 'frameId':
      return catalog.frame.map((e) => ({ itemId: e.id, name: e.name }))
    case 'partnerId':
      return catalog.partner.map((e) => ({ itemId: e.id, name: e.name }))
    case 'charaSlot':
    case 'characterId':
      return catalog.chara.map((e) => ({ itemId: e.id, name: e.name }))
    default:
      return []
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// 3. O.N.G.E.K.I. (ongeki)
// ═══════════════════════════════════════════════════════════════════════════════

export const ON9_APPEARANCE_FIELD_ORDER = [
  'cardId',
  'characterId',
  'nameplateId',
  'trophyId',
  'characterVoiceNo',
  'systemVoiceId',
] as const

export type On9AppearanceField = (typeof ON9_APPEARANCE_FIELD_ORDER)[number]

export const ON9_FIELD_ALL_ITEMS_KEY: Record<On9AppearanceField, string> = {
  cardId: 'card',
  characterId: 'chara',
  nameplateId: 'nameplate',
  trophyId: 'trophy',
  characterVoiceNo: 'profileVoice',
  systemVoiceId: 'systemVoice',
}

export const ON9_IKINDS = {
  card: 1,
  namePlate: 2,
  trophy: 3,
} as const

export interface On9CardCatalogMeta {
  id: number
  name: string
  charaId?: number
  charaName?: string
  rarity?: string
  attribute?: string
  skillId?: number
  skillName?: string
  choKaikaSkillId?: number
  choKaikaSkillName?: string
}

export interface On9CharaCatalogMeta {
  id: number
  name: string
  isCommunicationTarget?: boolean
  graphicCardId?: number
}

export interface On9CatalogItemMeta {
  id: number
  name: string
  charaId?: number
  charaName?: string
  attachCharaIds?: number[]
}

export interface On9CollectibleCatalog {
  card: On9CardCatalogMeta[]
  nameplate: On9CatalogItemMeta[]
  trophy: On9CatalogItemMeta[]
  chara: On9CharaCatalogMeta[]
  costume: On9CatalogItemMeta[]
  attachment: On9CatalogItemMeta[]
  profileVoice: On9CatalogItemMeta[]
  systemVoice: On9CatalogItemMeta[]
  byKey: Record<string, Record<string, On9CatalogItemMeta & On9CardCatalogMeta & On9CharaCatalogMeta>>
}

export function isOn9EquippableChara(charaId: number, meta?: { isCommunicationTarget?: unknown } | null): boolean {
  if (typeof meta?.isCommunicationTarget === 'boolean') return meta.isCommunicationTarget
  return charaId >= 1000 && charaId <= 1016
}

const MOCK_ON9_CATALOG: On9CollectibleCatalog = (() => {
  const card: On9CardCatalogMeta[] = [
    { id: 1001, name: '[Re:Fresh] Akari Hoshizaki', charaId: 1000, charaName: 'Akari Hoshizaki', rarity: 'SSR', attribute: 'FIRE', skillId: 101, skillName: 'Attack +15%', choKaikaSkillId: 102, choKaikaSkillName: 'Attack +20%' },
    { id: 1002, name: '[Re:Fresh] Yuzu Fujisawa', charaId: 1001, charaName: 'Yuzu Fujisawa', rarity: 'SSR', attribute: 'LEAF', skillId: 201, skillName: 'Boost +14%', choKaikaSkillId: 202, choKaikaSkillName: 'Boost +18%' },
    { id: 1003, name: '[Re:Fresh] Aoi Misumi', charaId: 1002, charaName: 'Aoi Misumi', rarity: 'SSR', attribute: 'AQUA', skillId: 301, skillName: 'Guard +15%', choKaikaSkillId: 302, choKaikaSkillName: 'Guard +20%' },
    { id: 1004, name: '[R.B.P.] Riku Kujo', charaId: 1003, charaName: 'Riku Kujo', rarity: 'SR', attribute: 'FIRE', skillId: 103, skillName: 'Attack +12%', choKaikaSkillId: 104, choKaikaSkillName: 'Attack +16%' },
    { id: 1005, name: '[Bitter Sweet] Rio Takase', charaId: 1004, charaName: 'Rio Takase', rarity: 'SSR', attribute: 'AQUA', skillId: 303, skillName: 'Boss Attack +18%', choKaikaSkillId: 304, choKaikaSkillName: 'Boss Attack +22%' },
    { id: 1006, name: '[7EVENDAYS] Tsumugi Aizaki', charaId: 1005, charaName: 'Tsumugi Aizaki', rarity: 'SR', attribute: 'LEAF', skillId: 203, skillName: 'Bell Boost +12%', choKaikaSkillId: 204, choKaikaSkillName: 'Bell Boost +16%' },
    { id: 1007, name: '[ASTERISM] Akari Live', charaId: 1000, charaName: 'Akari Hoshizaki', rarity: 'R', attribute: 'FIRE', skillId: 105, skillName: 'Attack +8%' },
    { id: 1008, name: '[Starter] Akari Uniform', charaId: 1000, charaName: 'Akari Hoshizaki', rarity: 'N', attribute: 'FIRE', skillId: 100, skillName: 'Attack +5%' },
  ]
  const chara: On9CharaCatalogMeta[] = [
    { id: 1000, name: 'Akari Hoshizaki', isCommunicationTarget: true, graphicCardId: 1001 },
    { id: 1001, name: 'Yuzu Fujisawa', isCommunicationTarget: true, graphicCardId: 1002 },
    { id: 1002, name: 'Aoi Misumi', isCommunicationTarget: true, graphicCardId: 1003 },
    { id: 1003, name: 'Riku Kujo', isCommunicationTarget: true, graphicCardId: 1004 },
    { id: 1004, name: 'Rio Takase', isCommunicationTarget: true, graphicCardId: 1005 },
    { id: 1005, name: 'Tsumugi Aizaki', isCommunicationTarget: true, graphicCardId: 1006 },
  ]
  const nameplate: On9CatalogItemMeta[] = [
    { id: 1, name: 'ONGEKI Re:Fresh Plate' },
    { id: 201, name: 'ASTERISM Live Plate' },
    { id: 202, name: 'Schale Collaboration Plate' },
    { id: 203, name: 'bright MEMORY Gold Plate' },
  ]
  const trophy: On9CatalogItemMeta[] = [
    { id: 1, name: 'ALL BREAK MASTER' },
    { id: 301, name: 'Re:Fresh Challenger' },
    { id: 302, name: 'Apollo [SSS+]' },
    { id: 303, name: 'Rating Master 16.00' },
  ]
  const costume: On9CatalogItemMeta[] = [
    { id: 1, name: 'School Uniform', charaId: 1000 },
    { id: 2, name: 'Stage Dress (ASTERISM)', charaId: 1000 },
    { id: 3, name: 'School Uniform', charaId: 1001 },
    { id: 4, name: 'Summer Live Outfit', charaId: 1001 },
    { id: 5, name: 'School Uniform', charaId: 1002 },
  ]
  const attachment: On9CatalogItemMeta[] = [
    { id: 1, name: 'Star Hairclip', attachCharaIds: [1000, 1001, 1002, 1003] },
    { id: 2, name: 'Ribbon Headset', attachCharaIds: [1000, 1002, 1004] },
    { id: 3, name: 'Halo Pin', attachCharaIds: [1000, 1001, 1002, 1003, 1004, 1005] },
  ]
  const profileVoice: On9CatalogItemMeta[] = [
    { id: 10001, name: 'Akari Greeting', charaId: 1000 },
    { id: 10002, name: 'Akari Cheer!', charaId: 1000 },
    { id: 10011, name: 'Yuzu Greeting', charaId: 1001 },
    { id: 10021, name: 'Aoi Greeting', charaId: 1002 },
  ]
  const systemVoice: On9CatalogItemMeta[] = [
    { id: 1000, name: 'Akari System Voice' },
    { id: 1001, name: 'Yuzu System Voice' },
    { id: 1002, name: 'Aoi System Voice' },
    { id: 1003, name: 'Riku System Voice' },
  ]
  const toMap = <T extends { id: number }>(rows: T[]) => Object.fromEntries(rows.map((r) => [String(r.id), r]))
  return {
    card,
    nameplate,
    trophy,
    chara,
    costume,
    attachment,
    profileVoice,
    systemVoice,
    byKey: {
      card: toMap(card),
      nameplate: toMap(nameplate),
      trophy: toMap(trophy),
      chara: toMap(chara),
      profileVoice: toMap(profileVoice),
      systemVoice: toMap(systemVoice),
    },
  }
})()

export async function loadOn9CollectibleCatalog(): Promise<On9CollectibleCatalog> {
  if (IS_MOCK_DEMO) return MOCK_ON9_CATALOG
  const base = ASSETS.on9Base
  const [card, nameplate, trophy, chara, costume, attachment, allRaw] = await Promise.all([
    fetchJsonOr<On9CardCatalogMeta[]>(assetUrl(base, 'card.json'), []),
    fetchJsonOr<On9CatalogItemMeta[]>(assetUrl(base, 'nameplate.json'), []),
    fetchJsonOr<On9CatalogItemMeta[]>(assetUrl(base, 'trophy.json'), []),
    fetchJsonOr<On9CharaCatalogMeta[]>(assetUrl(base, 'chara.json'), []),
    fetchJsonOr<On9CatalogItemMeta[]>(assetUrl(base, 'costume.json'), []),
    fetchJsonOr<On9CatalogItemMeta[]>(assetUrl(base, 'attachment.json'), []),
    fetchJsonOr<Record<string, Record<string, On9CatalogItemMeta & On9CardCatalogMeta & On9CharaCatalogMeta>>>(
      '/d/ongeki/00/all-items.json',
      {},
    ),
  ])
  const objToList = (rec?: Record<string, On9CatalogItemMeta>) =>
    Object.entries(rec ?? {})
      .map(([id, meta]) => ({ ...meta, id: Number(id) }))
      .filter((x) => Number.isFinite(x.id))
  const profileVoice = objToList(allRaw.profileVoice)
  const systemVoice = objToList(allRaw.systemVoice)
  const toMap = <T extends { id: number }>(rows: T[]) => Object.fromEntries(rows.map((r) => [String(r.id), r]))
  return {
    card,
    nameplate,
    trophy,
    chara,
    costume,
    attachment,
    profileVoice,
    systemVoice,
    byKey: {
      card: { ...(allRaw.card ?? {}), ...toMap(card) },
      nameplate: { ...(allRaw.nameplate ?? {}), ...toMap(nameplate) },
      trophy: { ...(allRaw.trophy ?? {}), ...toMap(trophy) },
      chara: { ...(allRaw.chara ?? {}), ...toMap(chara) },
      profileVoice: { ...(allRaw.profileVoice ?? {}), ...toMap(profileVoice) },
      systemVoice: { ...(allRaw.systemVoice ?? {}), ...toMap(systemVoice) },
    },
  }
}

export function resolveOn9ItemName(field: string, itemId: number, catalog: On9CollectibleCatalog | null): string {
  if (itemId <= 0) return '—'
  const key = ON9_FIELD_ALL_ITEMS_KEY[field as On9AppearanceField]
  return catalog?.byKey[key]?.[String(itemId)]?.name || `#${itemId}`
}

export function on9CollectibleHasImage(field: string): boolean {
  return field === 'cardId' || field === 'nameplateId' || field === 'characterId'
}

export function on9IsWidePreview(field: string): boolean {
  return field === 'nameplateId'
}

export function on9CollectibleImageUrl(
  field: string,
  itemId: number,
  catalog: On9CollectibleCatalog | null,
): string | null {
  if (itemId <= 0 || !on9CollectibleHasImage(field)) return null
  if (IS_MOCK_DEMO) {
    const label = resolveOn9ItemName(field, itemId, catalog)
    if (field === 'nameplateId') return bannerSvg(itemId + 41, label, `#${itemId}`)
    return avatarSvg(itemId + 17, label.replace(/[^a-zA-Z0-9\u4e00-\u9fa5]/g, '') || String(itemId))
  }
  const base = ASSETS.on9Base
  const pad6 = (n: number) => String(Math.max(0, Math.floor(n))).padStart(6, '0')
  if (field === 'cardId') return assetUrl(base, `card/UI_Card_${pad6(itemId)}.webp`)
  if (field === 'nameplateId') return assetUrl(base, `nameplate/UI_UserPlate_${pad6(itemId)}.webp`)
  if (field === 'characterId') {
    const cardId = Number(catalog?.byKey.chara?.[String(itemId)]?.graphicCardId ?? 0)
    return cardId > 0 ? assetUrl(base, `card/UI_Card_${pad6(cardId)}.webp`) : null
  }
  return null
}

export function buildOn9OwnedRows(
  userItems: UserItemRow[],
  ownedCardIds: number[],
  ownedCharIds: number[],
  user: Record<string, unknown>,
  catalog: On9CollectibleCatalog | null,
): CollectibleSelectRow[] {
  const ofKind = (kind: number) => userItems.filter((x) => x.itemKind === kind).map((x) => x.itemId)
  const buildIdRow = (field: On9AppearanceField, ids: number[]): CollectibleSelectRow => {
    const cur = Number(user[field] ?? 0) || 0
    const set = new Set(ids.filter((n) => Number.isFinite(n) && n > 0))
    if (cur > 0) set.add(cur)
    return {
      field,
      allItemsKey: ON9_FIELD_ALL_ITEMS_KEY[field],
      options: [...set]
        .sort((a, b) => a - b)
        .map((itemId) => ({ itemId, name: resolveOn9ItemName(field, itemId, catalog) })),
    }
  }

  const equipChar = Number(user.characterId ?? 0) || 0
  const profileVoices = (catalog?.profileVoice ?? []).filter((v) => Number(v.charaId) === equipChar)
  const voiceCur = Number(user.characterVoiceNo ?? 0) || 0
  const voiceOpts = [{ itemId: 0, name: '—' }, ...profileVoices.map((v) => ({ itemId: v.id, name: v.name }))]
  if (voiceCur > 0 && !voiceOpts.some((o) => o.itemId === voiceCur)) {
    voiceOpts.push({ itemId: voiceCur, name: resolveOn9ItemName('characterVoiceNo', voiceCur, catalog) })
  }

  const sysCur = Number(user.systemVoiceId ?? 0) || 0
  const sysOpts = [
    { itemId: 0, name: '—' },
    ...(catalog?.systemVoice ?? []).map((v) => ({ itemId: v.id, name: v.name })),
  ]
  if (sysCur > 0 && !sysOpts.some((o) => o.itemId === sysCur)) {
    sysOpts.push({ itemId: sysCur, name: resolveOn9ItemName('systemVoiceId', sysCur, catalog) })
  }

  return [
    buildIdRow('cardId', [...ownedCardIds, ...ofKind(ON9_IKINDS.card)]),
    buildIdRow(
      'characterId',
      ownedCharIds.filter((id) => isOn9EquippableChara(id, catalog?.byKey.chara?.[String(id)])),
    ),
    buildIdRow('nameplateId', ofKind(ON9_IKINDS.namePlate)),
    buildIdRow('trophyId', ofKind(ON9_IKINDS.trophy)),
    { field: 'characterVoiceNo', allItemsKey: 'profileVoice', options: voiceOpts },
    { field: 'systemVoiceId', allItemsKey: 'systemVoice', options: sysOpts },
  ]
}

export function buildOn9CatalogOptions(
  field: string,
  catalog: On9CollectibleCatalog,
  user: Record<string, unknown>,
): CollectibleOption[] {
  switch (field) {
    case 'cardId':
      return catalog.card.map((e) => ({ itemId: e.id, name: e.name }))
    case 'characterId':
      return catalog.chara
        .filter((e) => isOn9EquippableChara(e.id, e))
        .map((e) => ({ itemId: e.id, name: e.name }))
    case 'nameplateId':
      return catalog.nameplate.map((e) => ({ itemId: e.id, name: e.name }))
    case 'trophyId':
      return catalog.trophy.map((e) => ({ itemId: e.id, name: e.name }))
    case 'characterVoiceNo': {
      const equipChar = Number(user.characterId ?? 0) || 0
      return [
        { itemId: 0, name: '—' },
        ...catalog.profileVoice
          .filter((v) => !equipChar || Number(v.charaId) === equipChar)
          .map((v) => ({ itemId: v.id, name: v.name })),
      ]
    }
    case 'systemVoiceId':
      return [{ itemId: 0, name: '—' }, ...catalog.systemVoice.map((v) => ({ itemId: v.id, name: v.name }))]
    default:
      return []
  }
}

/** CHUNITHM character art. `_02` is the face used as an avatar; `_00` is the full-body collectible. */
export function chu3CharacterFaceUrl(
  characterId?: number | null,
  variant: '00' | '02' = '02',
): string | null {
  const id = Number(characterId ?? 0)
  if (!Number.isFinite(id) || id <= 0) return null
  if (IS_MOCK_DEMO) return chu3CollectibleImageUrl('characterId', id, null)
  const base = ASSETS.chu3Base
  const pre = String(Math.floor(id / 10)).padStart(4, '0')
  const suf = String(Math.floor(id % 10)).padStart(2, '0')
  return assetUrl(base, `chara/CHU_UI_Character_${pre}_${suf}_${variant}.webp`)
}

export function gameAvatarUrls(
  game?: string | null,
  opts?: {
    iconId?: number | null
    characterId?: number | null
    cardId?: number | null
  },
): string[] {
  const out: string[] = []
  const push = (url: string | null | undefined) => {
    if (url && !out.includes(url)) out.push(url)
  }
  const iconId = Number(opts?.iconId ?? 0)
  const characterId = Number(opts?.characterId ?? 0)
  const cardId = Number(opts?.cardId ?? 0)

  if (game === 'chu3') {
    if (Number.isFinite(characterId) && characterId > 0) {
      push(chu3CharacterFaceUrl(characterId, '02'))
      push(chu3CharacterFaceUrl(characterId, '00'))
    }
    if (Number.isFinite(iconId) && iconId > 0) {
      push(mai2CollectibleImageUrl('iconId', iconId, null))
    }
    return out
  }
  if (game === 'ongeki') {
    if (Number.isFinite(cardId) && cardId > 0) {
      push(on9CollectibleImageUrl('cardId', cardId, null))
    }
    if (Number.isFinite(characterId) && characterId > 0) {
      push(chu3CharacterFaceUrl(characterId, '02'))
      push(chu3CharacterFaceUrl(characterId, '00'))
    }
    return out
  }
  if (game === 'mai2') {
    if (Number.isFinite(iconId) && iconId > 0) {
      push(mai2CollectibleImageUrl('iconId', iconId, null))
    }
    return out
  }

  if (Number.isFinite(iconId) && iconId > 0) {
    push(mai2CollectibleImageUrl('iconId', iconId, null))
  }
  if (Number.isFinite(characterId) && characterId > 0) {
    push(chu3CharacterFaceUrl(characterId, '02'))
    push(chu3CharacterFaceUrl(characterId, '00'))
  }
  if (Number.isFinite(cardId) && cardId > 0) {
    push(on9CollectibleImageUrl('cardId', cardId, null))
  }
  return out
}

export function getCollectibleFieldLabel(field: string, locale: 'zh' | 'en' | 'ja'): string {
  const labels: Record<string, [string, string]> = {
    nameplateId: ['名牌', 'Nameplate'],
    plateId: ['名牌', 'Plate'],
    frameId: ['边框', 'Frame'],
    characterId: ['角色', 'Character'],
    trophyId: ['主称号', 'Main Trophy'],
    trophyIdSub1: ['副称号 1', 'Sub Trophy 1'],
    trophyIdSub2: ['副称号 2', 'Sub Trophy 2'],
    titleId: ['称号', 'Title'],
    iconId: ['头像', 'Icon'],
    partnerId: ['伙伴', 'Partner'],
    charaSlot: ['旅行伙伴编队', 'Character Team'],
    mapIconId: ['地图图标', 'Map Icon'],
    voiceId: ['系统语音', 'System Voice'],
    avatarWear: ['企鹅服装', 'Avatar Wear'],
    avatarHead: ['企鹅头饰', 'Avatar Head'],
    avatarFace: ['企鹅表情', 'Avatar Face'],
    avatarSkin: ['企鹅皮肤', 'Avatar Skin'],
    avatarItem: ['企鹅手持', 'Avatar Item'],
    avatarFront: ['企鹅前景', 'Avatar Front'],
    avatarBack: ['企鹅背景', 'Avatar Back'],
    stageId: ['舞台', 'Stage'],
    mateId: ['伙伴 (Mate)', 'Mate'],
    cardId: ['卡牌', 'Card'],
    characterVoiceNo: ['领航语音', 'Profile Voice'],
    systemVoiceId: ['系统语音', 'System Voice'],
  }
  const hit = labels[field]
  if (!hit) return field
  if (locale === 'zh') return hit[0]
  if (locale === 'ja') return JA_BY_EN[hit[1]] ?? hit[1]
  return hit[1]
}
