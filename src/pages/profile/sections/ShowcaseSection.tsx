import { useState } from 'react'
import { Heart, IdCard, Music } from 'lucide-react'
import type { MusicMeta } from '@/api/types'
import type { GameId } from '@/lib/config'
import { getCollectibleFieldLabel } from '@/lib/collectibleAssets'
import { useI18n } from '@/lib/i18n'
import { MusicJacket } from '@/pages/games/shared'
import { ProfileSection, type SectionAccess } from '../ProfileSection'
import { FAVORITE_CHARA_FIELD, SHOWCASE_FIELDS, type CollectibleResolver } from '../collectibles'

function Thumb({ src, wide }: { src: string | null; wide?: boolean }) {
  const [broken, setBroken] = useState(false)
  if (!src || broken) return null
  return (
    <img
      src={src}
      alt=""
      loading="lazy"
      onError={() => setBroken(true)}
      className={wide ? 'h-7 w-auto max-w-[88px] shrink-0 rounded object-contain' : 'h-9 w-9 shrink-0 rounded-md border border-border object-cover'}
    />
  )
}

export function ShowcaseSection({
  access,
  game,
  detail,
  collectibles,
  favoriteSongs,
  favoriteCharacter,
  catalog,
}: {
  access: SectionAccess
  game: GameId
  detail: Record<string, unknown> | undefined
  collectibles: CollectibleResolver
  favoriteSongs: number[]
  favoriteCharacter?: number
  catalog: Record<string, MusicMeta> | undefined
}) {
  const { bi, locale } = useI18n()
  const fields = SHOWCASE_FIELDS[game] ?? []
  const equipped = fields
    .map((f) => ({ field: f, id: Number(detail?.[f] ?? -1) }))
    .filter((e) => Number.isFinite(e.id) && e.id >= 0)
  const charaField = FAVORITE_CHARA_FIELD[game]
  if (fields.length === 0) return null

  return (
    <ProfileSection id="showcase" access={access} title={bi('名片', 'Showcase', 'ショーケース')} icon={<IdCard className="h-4 w-4" />}>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="min-w-0">
          <h3 className="mb-2 text-[11px] font-medium uppercase tracking-wider text-fg-subtle">{bi('装备中', 'Equipped')}</h3>
          {equipped.length === 0 ? (
            <p className="text-xs text-fg-subtle">{bi('读不到装备信息', 'No equipped items')}</p>
          ) : (
            <dl className="divide-y divide-border rounded-lg border border-border">
              {equipped.map((e) => (
                <div key={e.field} className="flex items-center justify-between gap-3 px-3 py-2">
                  <dt className="shrink-0 text-[11px] text-fg-subtle">{getCollectibleFieldLabel(e.field, locale)}</dt>
                  <dd className="flex min-w-0 items-center gap-2">
                    <Thumb src={collectibles.image(e.field, e.id)} wide={e.field === 'nameplateId' || e.field === 'plateId'} />
                    <span className="truncate text-xs font-medium text-fg">{collectibles.name(e.field, e.id)}</span>
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </div>
        <div className="min-w-0 space-y-4">
          {charaField && favoriteCharacter != null ? (
            <div>
              <h3 className="mb-2 text-[11px] font-medium uppercase tracking-wider text-fg-subtle">{bi('喜欢的角色', 'Favourite character')}</h3>
              <div className="flex items-center gap-2.5 rounded-lg border border-border px-3 py-2">
                <Thumb src={collectibles.image(charaField, favoriteCharacter)} />
                <Heart className="h-3.5 w-3.5 shrink-0 fill-[var(--pa)] text-[var(--pa)]" />
                <span className="truncate text-xs font-medium text-fg">{collectibles.name(charaField, favoriteCharacter)}</span>
              </div>
            </div>
          ) : null}
          <div>
            <h3 className="mb-2 text-[11px] font-medium uppercase tracking-wider text-fg-subtle">{bi('喜欢的曲目', 'Favourite songs')}</h3>
            {favoriteSongs.length === 0 ? (
              <p className="inline-flex items-center gap-1.5 text-xs text-fg-subtle">
                <Music className="h-3.5 w-3.5" />
                {bi('还没有选', 'None picked yet')}
              </p>
            ) : (
              <ul className="grid grid-cols-4 gap-2 sm:grid-cols-6 md:grid-cols-4">
                {favoriteSongs.map((id) => {
                  const meta = catalog?.[String(id)]
                  return (
                    <li key={id} className="min-w-0" title={meta?.name}>
                      <MusicJacket musicId={id} game={game} meta={meta} className="aspect-square h-auto w-full" />
                      <p className="mt-1 truncate text-[10px] text-fg-muted">{meta?.name ?? `#${id}`}</p>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        </div>
      </div>
    </ProfileSection>
  )
}
