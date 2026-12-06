import { useQuery } from '@tanstack/react-query'
import type { GameId } from '@/lib/config'
import {
  chu3CollectibleImageUrl,
  loadChu3CollectibleCatalog,
  loadMai2CollectibleCatalog,
  loadOn9CollectibleCatalog,
  mai2CollectibleImageUrl,
  on9CollectibleImageUrl,
  resolveChu3ItemName,
  resolveMai2ItemName,
  resolveOn9ItemName,
  type Chu3CollectibleCatalog,
  type Mai2CollectibleCatalog,
  type On9CollectibleCatalog,
} from '@/lib/collectibleAssets'

/** user-detail fields shown on the profile, per game (AquaDX settableFields). */
export const SHOWCASE_FIELDS: Partial<Record<GameId, string[]>> = {
  chu3: ['nameplateId', 'trophyId', 'characterId'],
  mai2: ['plateId', 'titleId', 'partnerId'],
  ongeki: ['nameplateId', 'trophyId', 'cardId'],
}

/** Field the "favourite character" picker uses. */
export const FAVORITE_CHARA_FIELD: Partial<Record<GameId, string>> = {
  chu3: 'characterId',
  mai2: 'partnerId',
  ongeki: 'characterId',
}

type AnyCatalog = Chu3CollectibleCatalog | Mai2CollectibleCatalog | On9CollectibleCatalog

export interface CollectibleResolver {
  ready: boolean
  name: (field: string, id: number) => string
  image: (field: string, id: number) => string | null
  characters: Array<{ id: number; name: string }>
}

export function useCollectibles(game: GameId, enabled = true): CollectibleResolver {
  const query = useQuery<AnyCatalog | null>({
    queryKey: ['collectible-catalog', game],
    enabled: enabled && (game === 'chu3' || game === 'mai2' || game === 'ongeki'),
    queryFn: () =>
      game === 'chu3' ? loadChu3CollectibleCatalog() : game === 'mai2' ? loadMai2CollectibleCatalog() : loadOn9CollectibleCatalog(),
    staleTime: 10 * 60_000,
  })
  const c = query.data ?? null
  if (game === 'chu3') {
    const cat = c as Chu3CollectibleCatalog | null
    return {
      ready: query.isSuccess,
      name: (f, id) => resolveChu3ItemName(f, id, cat),
      image: (f, id) => chu3CollectibleImageUrl(f, id, cat),
      characters: (cat?.character ?? []).map((r) => ({ id: r.id, name: r.name })),
    }
  }
  if (game === 'mai2') {
    const cat = c as Mai2CollectibleCatalog | null
    return {
      ready: query.isSuccess,
      name: (f, id) => resolveMai2ItemName(f, id, cat),
      image: (f, id) => mai2CollectibleImageUrl(f, id, cat),
      characters: (cat?.partner ?? []).map((r) => ({ id: r.id, name: r.name })),
    }
  }
  if (game === 'ongeki') {
    const cat = c as On9CollectibleCatalog | null
    return {
      ready: query.isSuccess,
      name: (f, id) => resolveOn9ItemName(f, id, cat),
      image: (f, id) => on9CollectibleImageUrl(f, id, cat),
      characters: (cat?.chara ?? []).map((r) => ({ id: r.id, name: r.name })),
    }
  }
  return { ready: false, name: (_f, id) => `#${id}`, image: () => null, characters: [] }
}
