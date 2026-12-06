import type { ReactNode } from 'react'
import {
  Activity,
  BookOpen,
  Camera,
  Clock,
  Cog,
  Flame,
  Heart,
  Layers,
  Library,
  ListMusic,
  ShieldCheck,
  SlidersHorizontal,
  Swords,
  Trophy,
  Users,
} from 'lucide-react'
import type { GameId } from '@/lib/config'

export type GameSection =
  | 'overview'
  | 'library'
  | 'songs'
  | 'playlogs'
  | 'collection'
  | 'rivals'
  | 'social'
  | 'favorites'
  | 'rank'
  | 'photos'
  | 'story'
  | 'claim'
  | 'ingame'
  | 'settings'
  | 'ranking'

type Bi = (zh: string, en: string, ja?: string) => string

export interface GameSectionDef {
  id: GameSection
  label: string
  icon: ReactNode
}

const ic = 'h-3.5 w-3.5'

/** Sections that still make sense when the user has no save for the game. */
export const NO_SAVE_SECTIONS: readonly GameSection[] = ['overview', 'library', 'settings', 'ranking']

/**
 * Every page a game has, in menu order. Used by both the sidebar (second-level
 * menu under each game) and the game page itself, so the two never drift apart.
 */
export function getGameSections(game: GameId, bi: Bi): GameSectionDef[] {
  const full = game === 'chu3' || game === 'mai2' || game === 'ongeki'
  const list: Array<GameSectionDef | false> = [
    { id: 'overview', label: bi('概览', 'Overview'), icon: <Activity className={ic} /> },
    full && { id: 'library', label: bi('乐曲列表', 'Music List'), icon: <Library className={ic} /> },
    { id: 'songs', label: bi('乐曲成绩', 'Songs'), icon: <ListMusic className={ic} /> },
    { id: 'playlogs', label: bi('最近游玩', 'Playlogs'), icon: <Clock className={ic} /> },
    (game === 'chu3' || game === 'mai2') && { id: 'claim', label: bi('理赔', 'Claim'), icon: <ShieldCheck className={ic} /> },
    full && { id: 'collection', label: bi('收藏品', 'Collectibles'), icon: <Layers className={ic} /> },
    game === 'chu3' && { id: 'favorites', label: bi('收藏夹', 'Favorites'), icon: <Heart className={ic} /> },
    full && { id: 'rivals', label: bi('Rivals', 'Rivals'), icon: <Users className={ic} /> },
    (game === 'chu3' || game === 'mai2') && {
      id: 'social',
      label: game === 'chu3' ? bi('团队', 'Team') : bi('社团', 'Circle'),
      icon: <Flame className={ic} />,
    },
    game === 'mai2' && { id: 'rank', label: bi('友人对战', 'Friend Battle'), icon: <Swords className={ic} /> },
    game === 'mai2' && { id: 'photos', label: bi('纪念照片', 'Photos'), icon: <Camera className={ic} /> },
    game === 'ongeki' && { id: 'story', label: bi('章节进度', 'Story'), icon: <BookOpen className={ic} /> },
    full && { id: 'ingame', label: bi('游戏内设置', 'In-game options'), icon: <SlidersHorizontal className={ic} /> },
    { id: 'settings', label: bi('功能设置', 'Game settings'), icon: <Cog className={ic} /> },
    { id: 'ranking', label: bi('排行榜', 'Ranking'), icon: <Trophy className={ic} /> },
  ]
  return list.filter((x): x is GameSectionDef => Boolean(x))
}

export function gameSectionPath(game: GameId, section: GameSection): string {
  return section === 'overview' ? `/games/${game}` : `/games/${game}/${section}`
}

/** Maps a URL segment (including old-frontend aliases) to a section. */
export function parseGameSection(v: string | undefined): GameSection | null {
  switch ((v ?? '').toLowerCase()) {
    case 'library':
    case 'music-list':
      return 'library'
    case 'songs':
    case 'music':
      return 'songs'
    case 'playlogs':
    case 'recent':
      return 'playlogs'
    case 'collection':
    case 'collectibles':
      return 'collection'
    case 'rivals':
    case 'friends':
      return 'rivals'
    case 'social':
    case 'team':
    case 'circle':
      return 'social'
    case 'favorites':
      return 'favorites'
    case 'rank':
      return 'rank'
    case 'photos':
    case 'pictures':
      return 'photos'
    case 'story':
      return 'story'
    case 'ingame':
    case 'user-option':
      return 'ingame'
    case 'claim':
      return 'claim'
    case 'settings':
    case 'options':
      return 'settings'
    case 'ranking':
      return 'ranking'
    default:
      return null
  }
}
