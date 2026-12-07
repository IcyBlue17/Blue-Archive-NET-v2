# Blue-Archive-NET API Contract

Concise, authoritative HTTP API specification for the ground-up rewrite of Blue-Archive-NET against AquaDX (`/api/v2/*`) and SorutoDX (`/api/sdx/*`).

---

## 0. Transport, Auth & Error Conventions

| Namespace | Auth | Params / Body | Notes |
| --- | --- | --- | --- |
| `/api/v2/*` (user/game/card/settings/bridge/transfer) | Query param `?token=<jwt>` | Query string params; optional `application/json` body or `multipart/form-data` | AquaDX controllers accept `ANY` (client uses `POST` unless noted `GET`). |
| `/api/v2/admin/*` | Query param `?token=<jwt>` (`POST /api/v2/admin/config/reload` uses `Authorization: Bearer <jwt>`) | Query string + `application/json` body | Legacy AquaDX admin endpoints. |
| `/api/sdx/*` | Header `Authorization: Bearer <jwt>` (omit on public routes) | Query string + `application/json` body | SorutoDX native endpoints. Optional headers: `X-SDX-Reason`, `X-SDX-Confirm-Token`. |

- **Errors**: Non-2xx returns plain text message or JSON `{ error?: string, message?: string }`. Plain text `"Invalid token"` clears local token and redirects to `/login`.
- **Pagination (v2)**: `{ content: T[], totalPages: number, totalElements: number }` (`page` is 0-indexed).
- **Pagination (sdx)**: `PaginatedResp<T> = { items: T[], total: number, page: number, size: number, totalPages: number }` (`page` is 0-indexed).
- **DangerGuard (sdx)**: Destructive actions require `{ confirmToken: string, reason: string }` in JSON body AND headers `X-SDX-Confirm-Token` + `X-SDX-Reason` (token issued by `POST /api/sdx/admin/confirm`).
- **Static Game Data (public GET)**:
  - `/d/{game}/00/all-music.json` -> `Record<string, MusicMeta>`
  - `/d/{game}/00/all-items.json` -> game-specific static item catalog (for `chu3` may be hosted at `all-items.json` on asset host)

---

## 1. Auth & User (`/api/v2/user/*`)

### Shared Types
```ts
type AquaNetUser = {
  auId?: number; username: string; displayName: string; email?: string;
  country: string; region?: string; regTime: number; lastLogin?: number;
  profileLocation?: string | null; profileBio?: string | null; profilePicture?: string | null;
  optOutOfLeaderboard?: boolean; emailConfirmed?: boolean;
  ghostCard?: Card; cards?: Card[]; keychip?: string | null;
}
type Card = {
  id?: number; extId?: number; luid: string;
  registerTime?: string; accessTime?: string; isGhost?: boolean; rankingBanned?: boolean;
}
type OAuthLinkedAccount = { provider: string; providerUserId?: string; providerEmail?: string; providerName?: string }
type PasskeyCredentialRow = { credentialId: string; label?: string; createdAt?: string }
type BotBindingInfo = { externalUserId: string; externalUsername?: string | null; createdAt: number; updatedAt: number }
```

### Account & Session
| Method | Path | Auth | Query / Body | Response |
| --- | --- | --- | --- | --- |
| `POST` | `/api/v2/user/register` | No | Query: `username`, `email`, `password`, `turnstile` | `unknown` (ok / status) |
| `POST` | `/api/v2/user/login` | No | Query: `email`, `password`, `turnstile` | `{ token: string }` |
| `POST` | `/api/v2/user/logout` | Token | — | `null` / ok |
| `POST` | `/api/v2/user/reset-password` | No | Query: `email`, `turnstile` | `unknown` |
| `POST` | `/api/v2/user/change-password` | No | Query: `token` (reset token), `password` | `unknown` |
| `POST` | `/api/v2/user/confirm-email` | No | Query: `token` (email confirm token) | `unknown` |
| `POST` | `/api/v2/user/resend-confirmation` | Token | — | `unknown` |
| `POST` | `/api/v2/user/me` | Token | — | `AquaNetUser` |
| `POST` | `/api/v2/user/user-info` | Optional | Query: `username` | `AquaNetUser` (public profile) |
| `POST` | `/api/v2/user/setting` | Token | Query: `key` (note: `'password'` sent as `'pwHash'`), `value` | `unknown` |
| `POST` | `/api/v2/user/upload-pfp` | Token | `multipart/form-data`: `file` | `unknown` |
| `POST` | `/api/v2/user/change-region` | Token | Query: `regionId` (int as string) | `unknown` |
| `POST` | `/api/v2/user/delete-account` | Token | — | `unknown` |

### Keychips
| Method | Path | Auth | Query / Body | Response |
| --- | --- | --- | --- | --- |
| `POST` | `/api/v2/user/keychip` | Token | — | `{ keychips?: string[] }` |
| `POST` | `/api/v2/user/keychip/allocate` | Token | — | `{ keychipId: string }` |
| `POST` | `/api/v2/user/keychip/add` | Token | Query: `keychipId` | `unknown` |
| `POST` | `/api/v2/user/keychip/delete` | Token | Query: `keychipId` | `unknown` |

### Bot Binding
| Method | Path | Auth | Query / Body | Response |
| --- | --- | --- | --- | --- |
| `POST` | `/api/v2/user/bot-binding` | Token | — | `{ binding?: BotBindingInfo \| null }` |
| `POST` | `/api/v2/user/bot-binding/code` | Token | — | `{ code: string, expiresAt: number }` |
| `POST` | `/api/v2/user/bot-binding/unbind` | Token | — | `unknown` |

### OAuth
| Method | Path | Auth | Query / Body | Response |
| --- | --- | --- | --- | --- |
| `GET` | `/api/v2/user/oauth/providers` | No | — | `string[]` or `{ providers: string[] }` |
| `GET` | `/api/v2/user/oauth/accounts` | Token | — | `OAuthLinkedAccount[]` or `{ accounts?: ..., linked?: ... }` |
| `GET` | `/api/v2/user/oauth/bind/{provider}` | Token | Browser redirect (`?token=<jwt>`) | `302` -> `/oauth2/authorization/{provider}` |
| `GET` | `/oauth2/authorization/{provider}` | No | Browser redirect (OAuth login flow) | `302` to provider |
| `POST` | `/api/v2/user/oauth/unlink` | Token | Query: `provider` | `null` |

### Passkey (WebAuthn)
| Method | Path | Auth | Query / Body | Response |
| --- | --- | --- | --- | --- |
| `POST` | `/api/v2/user/passkey/register/options` | Token | — | `PublicKeyCredentialCreationOptionsJSON` (may be wrapped in `{ options }` or `{ optionsJSON }`) |
| `POST` | `/api/v2/user/passkey/register/verify` | Token | JSON: `RegistrationResponseJSON` | `unknown` |
| `POST` | `/api/v2/user/passkey/login/options` | No | — | `PublicKeyCredentialRequestOptionsJSON` (may be wrapped in `{ options }` or `{ optionsJSON }`) |
| `POST` | `/api/v2/user/passkey/login/verify` | No | JSON: `AuthenticationResponseJSON` | `{ token?: string }` |
| `POST` | `/api/v2/user/passkey/list` | Token | — | `PasskeyCredentialRow[]` or `{ credentials: PasskeyCredentialRow[] }` (snake/camel tolerant) |
| `POST` | `/api/v2/user/passkey/remove` | Token | JSON: `{ credentialId: string }` | `null` |

---

## 2. Cards, Bridge & Transfer

### Cards (`/api/v2/card/*` & `/api/sdx/card/spad0`)
```ts
type CardSummaryGame = { name: string; rating: number; lastLogin: string }
type CardSummary = { mai2?: CardSummaryGame | null; chu3?: CardSummaryGame | null; ongeki?: CardSummaryGame | null; wacca?: CardSummaryGame | null; diva?: CardSummaryGame | null }
type Spad0ImportResult = { accessCode: string; companyCode: number; idm: string; dfc: number; registered: boolean; linked: boolean }
```
| Method | Path | Auth | Query / Body | Response |
| --- | --- | --- | --- | --- |
| `POST` | `/api/v2/card/summary` | Token | Query: `cardId` | `{ card: Card, summary: CardSummary }` |
| `POST` | `/api/v2/card/link` | Token | Query: `cardId` (`"xxxx xxxx xxxx xxxx xxxx"` or colon-hex FeliCa IDm), `migrate` (comma-separated games whose save on the card moves to the account, e.g. `mai2,chu3`; empty = none) | `unknown` |
| `POST` | `/api/v2/card/unlink` | Token | Query: `cardId` | `unknown` |
| `POST` | `/api/v2/card/user-games` | Optional | Query: `username` | `CardSummary` |
| `POST` | `/api/v2/card/default-game` | Token | Query: `game` | `unknown` |
| `POST` | `/api/sdx/card/spad0` | Bearer | JSON: `{ idBlockHex: string, spad0Hex: string, bindToUser: boolean }` | `Spad0ImportResult` |

### SDGB Bridge (`/api/v2/bridge/*`)
Feature-gated; may return `404`/`405`/`501` when bridge is disabled on backend.
```ts
type SdgbStatus = { enabled: boolean; ready: boolean; localOnlyMusicAbove: number; liveSessions: number; socks: boolean; maiEncoding: string }
type SdgbForward = { id: number; api: string; succeeded: boolean; detail: string; officialUserId: number; createdAt: string }
```
| Method | Path | Auth | Query / Body | Response |
| --- | --- | --- | --- | --- |
| `POST` | `/api/v2/bridge/qr-login` | Token | JSON: `{ qr: string }` | `{ accessCode: string }` |
| `GET` | `/api/v2/bridge/status` | Token | — | `SdgbStatus` |
| `GET` | `/api/v2/bridge/forwards` | Token | — | `SdgbForward[]` |

### Data Transfer (`/api/v2/transfer/*`)
```ts
type AllNetClient = { dns: string; card: string; keychip: string; game: string; version: string; [k: string]: unknown }
type TrCheckGood = { ok?: boolean; [k: string]: unknown }
type TrStreamMessage = { type?: string; message?: string; [k: string]: unknown }
```
| Method | Path | Auth | Query / Body | Response |
| --- | --- | --- | --- | --- |
| `POST` | `/api/v2/transfer/check` | Token | JSON: `AllNetClient` | `TrCheckGood` |
| `POST` | `/api/v2/transfer/pull` | Token | JSON: `AllNetClient` | **NDJSON stream** of `TrStreamMessage` |
| `POST` | `/api/v2/transfer/push` | Token | JSON: `{ client: AllNetClient, data: string }` | `unknown` |

---

## 3. Games (`/api/v2/game/{game}/*`)

Supported `{game}` values: `mai2` | `chu3` | `ongeki` | `wacca`.

### Generic Game Endpoints
```ts
type TrendEntry = { date: string; rating: number; plays?: number }
type RankCount = { name: string; count: number }
type GenericGamePlaylog = {
  musicId: number; level: number; playDate: string; achievement: number;
  maxCombo: number; totalCombo?: number; afterRating: number; beforeRating: number;
  isFullCombo?: boolean; isAllPerfect?: boolean; isAllJustice?: boolean; worldsEndTag?: string;
}
type GenericGameSummary = {
  name: string; iconId?: number; aquaUser?: AquaNetUser; serverRank: number;
  accuracy: number; rating: number; ratingHighest: number;
  ranks: RankCount[]; detailedRanks: Record<string, Record<string, number>>;
  maxCombo: number; fullCombo: number; allPerfect: number; totalScore: number;
  plays: number; totalPlayTime: number; joined: string; lastSeen: string; lastVersion: string;
  ratingComposition?: Record<string, unknown>; recent: GenericGamePlaylog[];
  rival?: boolean; rivalExtId?: number | null; favorites?: number[]; stageId?: number;
}
type GenericRankingPlayer = {
  rank: number; name: string; rating: number; lastSeen: string;
  accuracy: number; fullCombo: number; allPerfect: number; username: string;
}
```
- `GamePlayRecord` extends `GenericGamePlaylog` with per-game fields:
  - **chu3**: `id`, `romVersion`, `orderId`, `sortNumber`, `userPlayDate`, `placeId`, `customId`, `score`, `rank`, `track`, `maxChain`, `playerRating`, `judgeGuilty`, `judgeAttack`, `judgeJustice`, `judgeCritical`, `judgeHeaven`, `rateTap`, `rateHold`, `rateSlide`, `rateAir`, `rateFlick`, `isNewRecord`, `isContinue`, `isFreeToPlay`, `isClear`, `skillId`, `skillLevel`, `skillEffect`, `characterId`, `charaIllustId`, `playKind`, `placeName`, `commonId`, `regionId`, `machineType`, `ticketId`, `fullChainKind`.
  - **ongeki**: `techScore`, `techScoreRank`, `battleScore`, `battleScoreRank`, `platinumScore`, `judgeMiss`, `judgeHit`, `judgeBreak`, `judgeCriticalBreak`, `rateSideTap`, `rateSideHold`, `bellCount`, `totalBellCount`, `damageCount`, `overDamage`, `isFullBell`, `isAllBreak`, `isTechNewRecord`, `isBattleNewRecord`, `isOverDamageNewRecord`, `clearStatus`, `eventName`, `battlePoint`.
  - **mai2**: `deluxscore`, `maxDeluxscore`, `totalDeluxscore`, `syncStatus`, `comboStatus`, `tapCriticalPerfect`, `tapPerfect`, `tapGreat`, `tapGood`, `tapMiss`, `holdCriticalPerfect`, `holdPerfect`, `holdGreat`, `holdGood`, `holdMiss`, `touchCriticalPerfect`, `touchPerfect`, `touchGreat`, `touchGood`, `touchMiss`, `breakCriticalPerfect`, `breakPerfect`, `breakGreat`, `breakGood`, `breakMiss`.
- Music detail shapes returned by `user-music-from-list`:
  - `Chu3UserMusicDetail`: `{ musicId, level, playCount, scoreMax, missCount, maxComboCount, isFullCombo?, isAllJustice?, isSuccess?, fullChain, maxChain, scoreRank, isLock?, theoryCount, ext1 }`
  - `OngekiUserMusicDetail`: `{ musicId, level, playCount, techScoreMax, techScoreRank, battleScoreMax, battleScoreRank, platinumScoreMax, maxComboCount, maxOverKill, maxTeamOverKill, isFullBell?, isFullCombo?, isAllBreake?, isLock?, clearStatus?, isStoryWatched?, platinumScoreStar? }`
  - `Mai2UserMusicDetail`: `{ musicId, level, playCount, achievement, deluxscoreMax, scoreRank, comboStatus, syncStatus }`

| Method | Path | Auth | Query / Body | Response |
| --- | --- | --- | --- | --- |
| `POST` | `/api/v2/game/{game}/user-summary` | Optional | Query: `username` | `GenericGameSummary` |
| `POST` | `/api/v2/game/{game}/trend` | Optional | Query: `username` | `TrendEntry[]` |
| `POST` | `/api/v2/game/{game}/recent` | Optional | Query: `username` | `GamePlayRecord[]` |
| `POST` | `/api/v2/game/{game}/ranking` | Optional | Query: `page?` (int) | `GenericRankingPlayer[]` |
| `POST` | `/api/v2/game/{game}/user-music-from-list` | Optional | Query: `username`; JSON: `number[]` (music IDs) | `T[]` (`Chu3UserMusicDetail` / `Mai2UserMusicDetail` / `OngekiUserMusicDetail`) |
| `POST` | `/api/v2/game/{game}/user-detail` | Optional | Query: `username` | `Record<string, unknown>` (for `mai2`: includes `classRank?`, `courseRank?`, `playerRating?`) |
| `POST` | `/api/v2/game/{game}/user-detail-set` | Token | Query: `field`, `value` | `unknown` |
| `POST` | `/api/v2/game/{game}/user-option` | Token | — | `Record<string, number \| string \| null \| undefined> \| null` |
| `POST` | `/api/v2/game/{game}/user-option-set` | Token | Query: `field`, `value` (int as string) | `unknown` |
| `POST` | `/api/v2/game/{game}/change-name` | Token | Query: `newName` | `{ newName: string }` |
| `POST` | `/api/v2/game/{game}/set-rival` | Token | Query: `rivalUserName`, `isAdd` (`"true"`/`"false"`) | `unknown` |
| `POST` | `/api/v2/game/{game}/export` | Token | — | `Record<string, unknown>` |
| `POST` | `/api/v2/game/{game}/import` | Token | JSON: exported save data | `Record<string, unknown>` |
| `POST` | `/api/v2/game/{game}/import-music-detail` | Token | JSON: music detail payload | `Record<string, unknown>` |

### CHUNITHM (`chu3`) Specific
```ts
type Chu3FavoriteBox = { music: number[]; musicMax: number; character: number[]; characterMax: number }
type Chu3FavoriteKind = 1 | 3 // 1=music, 3=character
type Chu3RivalEntry = {
  rivalExtId: number; userName: string; playerRating: number; highestRating: number; level: number;
  teamId: number; teamName: string; characterId: number; charaIllustId: number;
  nameplateId: number; frameId: number; stageId: number; trophyId: number;
  classEmblemBase: number; classEmblemMedal: number;
  avatarWear: number; avatarHead: number; avatarFace: number; avatarSkin: number;
  avatarItem: number; avatarFront: number; avatarBack: number;
  isFavorite?: boolean; addedAt: string;
}
type Chu3TeamSummary = {
  teamId: number; teamName?: string; emblemId?: number; teamRank?: number;
  teamPoint?: number; myPoint?: number; memberCount?: number; leaderExtId?: number; leaderName?: string;
}
type Chu3TeamMember = {
  extId: number; userName: string; level: number; playerRating: number; highestRating: number;
  characterId: number; charaIllustId: number; teamPoint: number; lastPlayDate: string; isLeader: boolean;
}
type Chu3TeamDetail = Chu3TeamSummary & {
  isLeader?: boolean; canManage?: boolean; isMember?: boolean;
  createdAt?: string; updatedAt?: string; members?: Chu3TeamMember[];
}
type Chu3TeamRankEntry = {
  rank: number; teamId: number; teamName: string; emblemId: number;
  leaderExtId?: number; leaderName?: string; teamPoint: number; memberCount: number;
}
type Chu3TeamJoinResult = { status: 'pending'; id: number; teamId: number; teamName: string; emblemId: number; createdAt: string }
type Chu3TeamRequestBox = {
  incoming: { id: number; teamId: number; teamName: string; emblemId: number; applicantExtId: number; applicantName: string; applicantLevel: number; applicantRating: number; applicantCharacterId: number; createdAt: string }[];
  outgoing?: { id: number; teamId: number; teamName: string; emblemId: number; leaderExtId: number; leaderName: string; createdAt: string } | null;
}
type Chu3LxnsImportResult = {
  playerName?: string | null; friendCodeUsed?: number | null; createdLocalProfile: boolean;
  scoresFetched: number; scoresInserted: number; scoresUpdated: number; scoresUnchanged: number;
  recentsFetched: number; recentsInserted: number; recentsSkipped: number;
  currentRating: number; highestRating: number; lastPlayDate?: string | null; warnings: string[];
}
type Mai2LxnsImportResult = {
  playerName?: string | null; friendCodeUsed?: number | null; lxnsRating?: number | null;
  scoresFetched: number; scoresInserted: number; scoresUpdated: number; scoresUnchanged: number; scoresSkipped: number;
  currentRating: number; highestRating: number; warnings: string[];
}
```
| Method | Path | Auth | Query / Body | Response |
| --- | --- | --- | --- | --- |
| `POST` | `/api/v2/game/chu3/user-box` | Token | — | `{ user: unknown, items: unknown[], characters?: number[], characterRows?: { characterId: number, level: number }[] }` |
| `POST` | `/api/v2/game/chu3/user-character-unlock` | Token | Query: `characterId`, `level` | `{ characterId: number, level: number, isNewUnlock: boolean }` |
| `POST` | `/api/sdx/game/chu3/import/lxns` | Bearer | JSON: `{ lxnsToken: string, importRecent?: boolean }` (LXNS personal API key) | `Chu3LxnsImportResult` |
| `POST` | `/api/sdx/game/mai2/import/lxns` | Bearer | JSON: `{ lxnsToken: string }` (LXNS personal API key); 404 `Game data not found` without a maimai DX profile | `Mai2LxnsImportResult` |
| `POST` | `/api/v2/game/chu3/rival/list` | Token | — | `Chu3RivalEntry[]` |
| `POST` | `/api/v2/game/chu3/rival/add` | Token | Query: `username` | `Chu3RivalEntry` |
| `POST` | `/api/v2/game/chu3/rival/remove` | Token | Query: `rivalExtId` | `void` |
| `POST` | `/api/v2/game/chu3/rival/favorite-add` | Token | Query: `rivalExtId` | `Chu3RivalEntry` |
| `POST` | `/api/v2/game/chu3/rival/favorite-remove` | Token | Query: `rivalExtId` | `void` |
| `POST` | `/api/v2/game/chu3/favorite/list` | Token | — | `Chu3FavoriteBox` |
| `POST` | `/api/v2/game/chu3/favorite/add` | Token | Query: `kind` (`1`\|`3`), `id` | `Chu3FavoriteBox` |
| `POST` | `/api/v2/game/chu3/favorite/remove` | Token | Query: `kind` (`1`\|`3`), `id` | `Chu3FavoriteBox` |
| `POST` | `/api/v2/game/chu3/team` | Token | — | `Chu3TeamSummary` |
| `POST` | `/api/v2/game/chu3/team-detail` | Token | Query: `teamId?` | `Chu3TeamDetail` |
| `POST` | `/api/v2/game/chu3/team-create` | Token | Query: `teamName`, `emblemId` | `Chu3TeamDetail` |
| `POST` | `/api/v2/game/chu3/team-join` | Token | Query: `teamId` | `Chu3TeamJoinResult` |
| `POST` | `/api/v2/game/chu3/team-update` | Token | Query: `teamName`, `emblemId` | `Chu3TeamDetail` |
| `POST` | `/api/v2/game/chu3/team-leave` | Token | — | `{ status: string }` |
| `POST` | `/api/v2/game/chu3/team-disband` | Token | — | `{ status: string }` |
| `POST` | `/api/v2/game/chu3/team-set` | Token | Query: `teamId`, `teamName`, `emblemId` | `Chu3TeamSummary` |
| `POST` | `/api/v2/game/chu3/team-ranking` | Token | Query: `limit` (default `10`) | `Chu3TeamRankEntry[]` |
| `POST` | `/api/v2/game/chu3/team-requests` | Token | — | `Chu3TeamRequestBox` |
| `POST` | `/api/v2/game/chu3/team-request-cancel` | Token | — | `{ status: string }` |
| `POST` | `/api/v2/game/chu3/team-request-approve` | Token | Query: `requestId` | `Chu3TeamDetail` |
| `POST` | `/api/v2/game/chu3/team-request-reject` | Token | Query: `requestId` | `{ status: string }` |

### maimai DX (`mai2`) Specific
```ts
type Mai2CircleClass = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8
type Mai2CircleSummary = {
  circleId: number; circleName?: string; circleRank?: number; circlePoint?: number;
  circleClass?: Mai2CircleClass; myPoint?: number; memberCount?: number;
  leaderExtId?: number; leaderName?: string;
}
type Mai2CircleMember = {
  extId: number; userName: string; playerRating: number; highestRating: number;
  iconId: number; plateId: number; titleId: number; circlePoint: number; lastPlayDate: string; isLeader: boolean;
}
type Mai2CircleDetail = Mai2CircleSummary & {
  isLeader?: boolean; canManage?: boolean; isMember?: boolean; createdAt?: string; updatedAt?: string;
  classOverride?: Mai2CircleClass | null; autoCircleClass?: Mai2CircleClass; members?: Mai2CircleMember[];
}
type Mai2CircleRankEntry = {
  rank: number; circleId: number; circleName: string; circleClass?: Mai2CircleClass;
  leaderExtId?: number; leaderName?: string; circlePoint: number; memberCount: number;
}
type Mai2CircleJoinResult = { status: 'pending'; id: number; circleId: number; circleName: string; createdAt: string }
type Mai2CircleRequestBox = {
  incoming: { id: number; circleId: number; circleName: string; applicantExtId: number; applicantName: string; applicantRating: number; applicantIconId: number; createdAt: string }[];
  outgoing?: { id: number; circleId: number; circleName: string; leaderExtId: number; leaderName: string; createdAt: string } | null;
}
type Mai2RivalEntry = {
  rivalId: number; username: string; userName: string; playerRating: number; highestRating: number;
  iconId: number; plateId: number; titleId: number; lastPlayDate: string;
}
type Mai2RivalScore = { achievement: number; deluxscoreMax: number; comboStatus: number; syncStatus: number; scoreRank: number; playCount: number }
type Mai2RivalCompare = {
  rival: Mai2RivalEntry; wins: number; losses: number; draws: number;
  rows: { musicId: number; level: number; mine: Mai2RivalScore | null; rival: Mai2RivalScore | null; result: 'win' | 'lose' | 'draw' | null }[];
}
type Mai2MusicStats = {
  musicId: number;
  levels: {
    level: number; plays: number; players: number; avgAchievement: number; maxAchievement: number;
    scoreRanks: Record<string, number>; comboStatuses: Record<string, number>; syncStatuses: Record<string, number>;
    myRank: number | null;
    leaderboard: { rank: number; userName: string | null; anonymous: boolean; achievement: number; deluxscoreMax: number; comboStatus: number; syncStatus: number; scoreRank: number }[];
  }[];
}
type Mai2MusicStatsSummary = Record<string, { plays: number; players: number }>
type Mai2UserUdemae = {
  rate: number; maxRate: number; classValue: number; maxClassValue: number;
  totalWinNum: number; totalLoseNum: number; maxWinNum: number; maxLoseNum: number; winNum: number; loseNum: number;
  npcTotalWinNum: number; npcTotalLoseNum: number; npcMaxWinNum: number; npcMaxLoseNum: number; npcWinNum: number; npcLoseNum: number;
}
type Mai2FriendBattle = { classRank: number; udemae: Mai2UserUdemae }
type Mai2FriendSeasonRanking = { seasonId: number; point: number; rank: number; rewardGet: boolean; userName: string; recordDate: string }
```
| Method | Path | Auth | Query / Body | Response |
| --- | --- | --- | --- | --- |
| `POST` | `/api/v2/game/mai2/user-box` | Token | — | `{ user: unknown, items: unknown[], characters?: number[], characterRows?: { characterId: number, level?: number, awakening?: number, useCount?: number }[], intimateRows?: { partnerId: number, intimateLevel?: number, intimateCountRewarded?: number }[] }` |
| `POST` | `/api/v2/game/mai2/my-photo` | Token | — | `string[]` (photo file names) |
| `GET` | `/api/v2/game/mai2/my-photo/{fileName}` | Token | Query: `token` | `image/jpeg` binary |
| `POST` | `/api/v2/game/mai2/my-portrait` | Token | — | `{ hasPortrait: boolean, updatedAtMs: number }` |
| `GET` | `/api/v2/game/mai2/my-portrait/image` | Token | Query: `token`, `v?` (cache-buster `updatedAtMs`) | `image/jpeg` binary |
| `POST` | `/api/v2/game/mai2/upload-portrait` | Token | `multipart/form-data`: `file` | `unknown` |
| `POST` | `/api/v2/game/mai2/music-stats` | Token | Query: `musicId`, `limit?` | `Mai2MusicStats` |
| `POST` | `/api/v2/game/mai2/music-stats-summary` | Token | — | `Mai2MusicStatsSummary` |
| `POST` | `/api/v2/game/mai2/rival/list` | Token | — | `Mai2RivalEntry[]` |
| `POST` | `/api/v2/game/mai2/rival/add` | Token | Query: `username` | `Mai2RivalEntry` |
| `POST` | `/api/v2/game/mai2/rival/remove` | Token | Query: `rivalId` | `void` |
| `POST` | `/api/v2/game/mai2/rival/music` | Token | Query: `rivalId` | `Mai2RivalCompare` |
| `POST` | `/api/v2/game/mai2/friend-battle` | Token | — | `Mai2FriendBattle` |
| `POST` | `/api/v2/game/mai2/friend-battle-set` | Token | JSON: `{ classRank?: number } & Partial<Mai2UserUdemae>` | `Mai2FriendBattle` |
| `POST` | `/api/v2/game/mai2/friend-season` | Token | — | `Mai2FriendSeasonRanking[]` |
| `POST` | `/api/v2/game/mai2/friend-season-set` | Token | JSON: `{ seasonId: number, point?: number, rank?: number, rewardGet?: boolean, grantRewards?: boolean, rewards?: { itemType: string, itemId: number }[] }` | `Mai2FriendSeasonRanking` |
| `POST` | `/api/v2/game/mai2/circle` | Token | — | `Mai2CircleSummary` |
| `POST` | `/api/v2/game/mai2/circle-detail` | Token | Query: `circleId?` | `Mai2CircleDetail` |
| `POST` | `/api/v2/game/mai2/circle-create` | Token | Query: `circleName` | `Mai2CircleDetail` |
| `POST` | `/api/v2/game/mai2/circle-join` | Token | Query: `circleId` | `Mai2CircleJoinResult` |
| `POST` | `/api/v2/game/mai2/circle-update` | Token | Query: `circleName` | `Mai2CircleDetail` |
| `POST` | `/api/v2/game/mai2/circle-class-set` | Token | Query: `circleClass` (`0..8`, or `-1` for auto) | `Mai2CircleDetail` |
| `POST` | `/api/v2/game/mai2/circle-leave` | Token | — | `{ status: string }` |
| `POST` | `/api/v2/game/mai2/circle-disband` | Token | — | `{ status: string }` |
| `POST` | `/api/v2/game/mai2/circle-ranking` | Token | Query: `limit` (default `10`) | `Mai2CircleRankEntry[]` |
| `POST` | `/api/v2/game/mai2/circle-requests` | Token | — | `Mai2CircleRequestBox` |
| `POST` | `/api/v2/game/mai2/circle-request-cancel` | Token | — | `{ status: string }` |
| `POST` | `/api/v2/game/mai2/circle-request-approve` | Token | Query: `requestId` | `Mai2CircleDetail` |
| `POST` | `/api/v2/game/mai2/circle-request-reject` | Token | Query: `requestId` | `{ status: string }` |

### O.N.G.E.K.I. (`ongeki`) Specific
```ts
type OngekiRivalEntry = {
  rivalExtId: number; userName: string; playerRating: number; highestRating: number;
  level: number; battlePoint: number; bestBattlePoint: number;
  cardId: number; characterId: number; nameplateId: number; trophyId: number;
}
```
| Method | Path | Auth | Query / Body | Response |
| --- | --- | --- | --- | --- |
| `POST` | `/api/v2/game/ongeki/user-box` | Token | — | `{ user: unknown, items: unknown[], cards?: { cardId, level?, maxLevel?, exp?, digitalStock?, kaikaDate?, choKaikaDate?, skillId? }[], characters?: number[], characterRows?: { characterId, intimateLevel?, costumeId?, attachmentId? }[], decks?: { deckId, cardId1, cardId2, cardId3 }[] }` |
| `POST` | `/api/v2/game/ongeki/user-card-unlock` | Token | Query: `cardId` | `{ cardId: number, isNewUnlock: boolean }` |
| `POST` | `/api/v2/game/ongeki/user-character-unlock` | Token | Query: `characterId` | `{ characterId: number, isNewUnlock: boolean }` |
| `POST` | `/api/v2/game/ongeki/user-character-intimate-set` | Token | Query: `characterId`, `intimateLevel` | `{ characterId: number, intimateLevel: number }` |
| `POST` | `/api/v2/game/ongeki/user-card-training-set` | Token | Query: `cardId`, `level`, `maxLevel`, `exp`, `digitalStock`, `skillId`, `kaika` (`0`\|`1`), `choKaika` (`0`\|`1`) | `{ cardId, level, maxLevel, exp, digitalStock, skillId, kaikaDate: string, choKaikaDate: string }` |
| `POST` | `/api/v2/game/ongeki/user-character-outfit-set` | Token | Query: `characterId`, `costumeId`, `attachmentId` | `{ characterId: number, costumeId: number, attachmentId: number }` |
| `POST` | `/api/v2/game/ongeki/user-deck-set` | Token | Query: `deckId`, `cardId1`, `cardId2`, `cardId3` | `{ deckId: number, cardId1: number, cardId2: number, cardId3: number }` |
| `POST` | `/api/v2/game/ongeki/user-progress` | Token | — | `{ chapters: { chapterId, jewelCount, isStoryWatched, isClear }[], stories: { storyId, lastChapterId, jewelCount }[], memoryChapters: { chapterId, jewelCount, isDialogWatched, isStoryWatched, isBossWatched, isClear, isEndingWatched, gaugeId, gaugeNum }[] }` |
| `POST` | `/api/v2/game/ongeki/user-chapter-set` | Token | Query: `chapterId`, `jewelCount`, `isStoryWatched` (`0`\|`1`), `isClear` (`0`\|`1`) | `{ chapterId, jewelCount, isStoryWatched, isClear }` |
| `POST` | `/api/v2/game/ongeki/user-story-set` | Token | Query: `storyId`, `lastChapterId`, `jewelCount` | `{ storyId, lastChapterId, jewelCount }` |
| `POST` | `/api/v2/game/ongeki/user-memory-chapter-set` | Token | Query: `chapterId`, `jewelCount`, `isDialogWatched`, `isStoryWatched`, `isBossWatched`, `isClear`, `isEndingWatched`, `gaugeId`, `gaugeNum` | Same fields as numeric JSON object |
| `POST` | `/api/v2/game/ongeki/rival/list` | Token | — | `OngekiRivalEntry[]` |
| `POST` | `/api/v2/game/ongeki/rival/add` | Token | Query: `username` | `OngekiRivalEntry` |
| `POST` | `/api/v2/game/ongeki/rival/remove` | Token | Query: `rivalExtId` | `void` |

### WACCA (`wacca`)
Uses the generic `/api/v2/game/wacca/{user-summary,trend,recent,ranking,user-music-from-list,user-detail,user-detail-set,export,import}` routes.

---

## 4. Settings (`/api/v2/settings/*`)

```ts
type GameOption = { key: string; value: string | number | boolean | null; type: string; game: string }
```
| Method | Path | Auth | Query / Body | Response |
| --- | --- | --- | --- | --- |
| `POST` | `/api/v2/settings/get` | Token | — | `GameOption[]` |
| `POST` | `/api/v2/settings/set` | Token | Query: `key`, `value` (stringified) | `unknown` |

---

## 5. SorutoDX Places & Moderation (`/api/sdx/*`)

### Places / Arcades
```ts
type AllNetRegionsResp = {
  countries: { code: string; name: string }[];
  regions: Record<string, { id: number; key: string; name: string }[]>;
}
type SdxMachine = {
  id: number; serial: string; arcadeId: number; gameId?: string; board?: string;
  country?: string; timezone?: string; otaEnable: boolean; enabled: boolean; memo?: string;
  lastSeen?: string | null; lastIp?: string; lastGame?: string; lastVer?: string; online: boolean;
}
type SdxArcadeMember = { arcadeId: number; auId: number; username: string; displayName?: string; role: 'owner' | 'manager' | 'viewer' | string }
type SdxArcade = {
  id: number; placeId: string; placeIdOverride?: string; name: string; nickname: string;
  country: string; regionId: number; regionName0?: string; regionName1?: string; regionName2?: string; regionName3?: string;
  timezone: string; ip?: string; createdAt?: string; updatedAt?: string;
  role?: 'owner' | 'manager' | 'viewer' | string; machineCount?: number; isAdminAccess?: boolean;
  machines?: SdxMachine[]; members?: SdxArcadeMember[];
}
type SdxArcadePublic = {
  id: number; placeId: string; name: string; nickname?: string; country: string; regionId: number;
  regionName0?: string; regionName1?: string; regionName2?: string; regionName3?: string;
  timezone: string; machineCount: number; onlineCount: number;
  machines: { id: number; gameId: string; board?: string; online: boolean; lastSeen?: string | null }[];
}
type ArcadeWritePayload = {
  name: string; nickname?: string; country?: string; regionId?: number;
  regionName0?: string; regionName1?: string; regionName2?: string; regionName3?: string;
  timezone?: string; ip?: string;
}
type MachineWritePayload = {
  serial?: string; gameId?: string; board?: string; country?: string;
  timezone?: string; otaEnable?: boolean; enabled?: boolean; memo?: string;
}
```
| Method | Path | Auth | Query / Body | Response |
| --- | --- | --- | --- | --- |
| `GET` | `/api/sdx/allnet/regions` | No | — | `AllNetRegionsResp` |
| `GET` | `/api/sdx/arcade/mine` | Bearer | — | `{ arcades?: SdxArcade[] }` |
| `POST` | `/api/sdx/arcade` | Bearer | JSON: `ArcadeWritePayload` | `SdxArcade` |
| `GET` | `/api/sdx/arcade/{id}` | Bearer | — | `SdxArcade` |
| `PUT` | `/api/sdx/arcade/{id}` | Bearer | JSON: `Partial<ArcadeWritePayload>` | `SdxArcade` |
| `DELETE` | `/api/sdx/arcade/{id}` | Bearer | — | `{ deleted: boolean, id: number }` |
| `GET` | `/api/sdx/arcade/{id}/public` | No | — | `SdxArcadePublic` |
| `GET` | `/api/sdx/arcade/{id}/machines` | Bearer | — | `{ machines?: SdxMachine[] }` |
| `POST` | `/api/sdx/arcade/{id}/machines` | Bearer | JSON: `MachineWritePayload` | `SdxMachine` |
| `PATCH` | `/api/sdx/arcade/{id}/machines/{mid}` | Bearer | JSON: `Partial<MachineWritePayload>` | `SdxMachine` |
| `DELETE` | `/api/sdx/arcade/{id}/machines/{mid}` | Bearer | — | `unknown` |
| `GET` | `/api/sdx/arcade/{id}/members` | Bearer | — | `{ members?: SdxArcadeMember[] }` |
| `POST` | `/api/sdx/arcade/{id}/members` | Bearer | JSON: `{ username?: string, auId?: number, role: 'owner' \| 'manager' \| 'viewer' }` | `{ arcadeId: number, auId: number, role: string }` |
| `DELETE` | `/api/sdx/arcade/{id}/members/{auId}` | Bearer | — | `{ removed: boolean, arcadeId: number, auId: number }` |

### User Moderation (Reports & Appeals)
```ts
type ModerationKind = 'user_name' | 'mai2_circle_name' | 'chu3_team_name' | 'photo' | 'portrait'
type ReportResponse = { status: string; reportId: number; reportCount: number; threshold: number; queued: boolean; autoHidden: boolean; itemId: number }
type AppealResponse = {
  status: string;
  appeal: { id: number; sanctionId: number; auId: number; reason: string; status: string; moderationItemId?: number; createdAt: string; updatedAt: string };
}
```
| Method | Path | Auth | Query / Body | Response |
| --- | --- | --- | --- | --- |
| `POST` | `/api/sdx/report` | Bearer | JSON: `{ kind: ModerationKind, targetId: string, reason: string, content?: string }` | `ReportResponse` |
| `POST` | `/api/sdx/appeal` | Bearer | JSON: `{ sanctionId: number, reason: string }` | `AppealResponse` |

---

## 6. Admin (`/api/v2/admin/*` & `/api/sdx/admin/*`)

### 6A. Legacy AquaDX Admin (`/api/v2/admin/*`)

#### Status & Config
| Method | Path | Auth | Query / Body | Response |
| --- | --- | --- | --- | --- |
| `GET` | `/api/v2/admin/status` | Token | — | `{ isAdmin: boolean, username: string }` |
| `POST` | `/api/v2/admin/config/reload` | Bearer | — | `{ status: 'ok', sourcePath: string \| null, reloadedPrefixes: string[], chusan: { teamName, defaultTeamId, loginBonusEnable, allMusicUrl, remoteMusicCount }, oauth: { frontendBaseUrl, backendBaseUrl, allowedOrigins }, censor: { enabled, failOpen, baiduEnabled, openAiEnabled, openAiModel }, gameData: { chu3Events, chu3LoginBonusPresets, chu3LoginBonuses } }` |

#### Users (v2)
```ts
type AdminUserSummary = { id: number; username: string; displayName: string; email: string; lastLogin: number; regTime: number; cardCount: number }
type AdminCard = { id: number; extId: number; luid: string; registerTime: string; accessTime: string; isGhost: boolean; rankingBanned: boolean }
type AdminUserDetail = AdminUserSummary & {
  country: string; region: string; profileLocation: string | null; profileBio: string | null;
  profilePicture: string | null; optOutOfLeaderboard: boolean; emailConfirmed: boolean; ghostCard: AdminCard;
}
```
| Method | Path | Auth | Query / Body | Response |
| --- | --- | --- | --- | --- |
| `GET` | `/api/v2/admin/user/list` | Token | Query: `page`, `size`, `sort?` | `{ content: AdminUserSummary[], totalPages: number, totalElements: number }` |
| `GET` | `/api/v2/admin/user/search` | Token | Query: `q` | `AdminUserSummary[]` |
| `GET` | `/api/v2/admin/user/{auId}` | Token | — | `AdminUserDetail` |
| `PUT` | `/api/v2/admin/user/{auId}` | Token | JSON: `Partial<{ displayName, country, region, profileLocation, profileBio, optOutOfLeaderboard, emailConfirmed }>` | `AdminUserDetail` |
| `DELETE` | `/api/v2/admin/user/{auId}` | Token | — | `unknown` |
| `GET` | `/api/v2/admin/user/{auId}/cards` | Token | — | `AdminCard[]` |
| `PUT` | `/api/v2/admin/user/card/{cardId}/ban` | Token | JSON: `{ rankingBanned: boolean }` | `AdminCard` |

#### ALL.Net Title TLS & Download Order
```ts
type DownloadIni = {
  id: number; fileName: string; title: string; gameId: string; optVersion: string;
  orderTime?: string; gameDesc: string; partSize: string; imageUrl: string; optionalInstallUrls?: string;
  imageSize?: number; imageHash?: string; releaseTime?: string; reportUrl: string;
  reportInterval: number; releaseType: number; immediatelyRelease: number; note?: string;
  content: string; createdAt: number; updatedAt: number;
}
type DownloadIniWrite = Omit<DownloadIni, 'id' | 'content' | 'createdAt' | 'updatedAt'>
type DownloadAssignment = {
  id: number; serial: string; gameId: string; version: string; iniId: number;
  iniFileName: string; iniTitle: string; enabled: boolean; createdAt: number; updatedAt: number;
}
type DownloadAssignmentWrite = { serial: string; gameId: string; version: string; iniId: number; enabled: boolean }
type DownloadReport = {
  id: number; serial?: string; gameId?: string; version?: string; imageType: string;
  state?: number; totalSegmentCount?: string; downloadedSegmentCount?: string; payload: string; clientIp?: string; createdAt: number;
}
type LoaderState = {
  id: number; serial?: string; numFilesToDownload?: string; numFilesDownloaded?: string;
  downloadState?: string; payload: string; clientIp?: string; createdAt: number;
}
```
| Method | Path | Auth | Query / Body | Response |
| --- | --- | --- | --- | --- |
| `GET` | `/api/v2/admin/allnet/title-tls` | Token | — | `{ games: Record<string, boolean> }` |
| `POST` | `/api/v2/admin/allnet/title-tls` | Token | JSON: `{ gameId: string, enabled: boolean }` | `{ games: Record<string, boolean> }` |
| `GET` | `/api/v2/admin/allnet/download-order/ini` | Token | — | `DownloadIni[]` |
| `POST` | `/api/v2/admin/allnet/download-order/ini/preview` | Token | JSON: `Partial<DownloadIniWrite>` | `{ content: string }` |
| `POST` | `/api/v2/admin/allnet/download-order/ini` | Token | JSON: `Partial<DownloadIniWrite>` | `DownloadIni` |
| `POST` / `PUT` | `/api/v2/admin/allnet/download-order/ini/{id}/update` (or `/{id}`) | Token | JSON: `Partial<DownloadIniWrite>` | `DownloadIni` |
| `POST` / `DELETE` | `/api/v2/admin/allnet/download-order/ini/{id}/delete` (or `/{id}`) | Token | — | `{ status: string, id: number }` |
| `GET` | `/api/v2/admin/allnet/download-order/assignment` | Token | Query: `serial?` | `DownloadAssignment[]` |
| `POST` | `/api/v2/admin/allnet/download-order/assignment` | Token | JSON: `DownloadAssignmentWrite` | `DownloadAssignment` |
| `POST` / `PUT` | `/api/v2/admin/allnet/download-order/assignment/{id}/update` (or `/{id}`) | Token | JSON: `Partial<DownloadAssignmentWrite>` | `DownloadAssignment` |
| `POST` / `DELETE` | `/api/v2/admin/allnet/download-order/assignment/{id}/delete` (or `/{id}`) | Token | — | `{ status: string, id: number }` |
| `GET` | `/api/v2/admin/allnet/download-order/report` | Token | — | `DownloadReport[]` |
| `GET` | `/api/v2/admin/allnet/download-order/loader-state` | Token | — | `LoaderState[]` |

#### CHUNITHM Admin (Login Bonus, Unlock Challenge, Music Ranking)
```ts
type LoginBonusPreset = { id: number; version: number; presetName: string; isEnabled: boolean }
type LoginBonusEntry = { id: number; presetId: number; loginBonusName: string; presentId: number; presentName: string; itemNum: number; needLoginDayCount: number; loginBonusCategoryType: number }
type UnlockChallengeRow = { id: number; unlockChallengeId: number; challengeName: string; courseId1: number; courseId2: number; courseId3: number; courseId4: number; courseId5: number; borderScore: number; rewardId: number; rewardType: number; version: number }
type Chu3RankingEntry = { id: number; musicId: number; point: number; type: number; sortOrder: number; enable: boolean }
```
| Method | Path | Auth | Query / Body | Response |
| --- | --- | --- | --- | --- |
| `GET` | `/api/v2/admin/chusan/login-bonus/presets` | Token | — | `LoginBonusPreset[]` |
| `POST` | `/api/v2/admin/chusan/login-bonus/presets` | Token | JSON: `{ presetName, presetId?, isEnabled, isRepeatable }` | `LoginBonusPreset` |
| `PUT` | `/api/v2/admin/chusan/login-bonus/presets/{id}` | Token | JSON: `Partial<{ presetName, isEnabled }>` | `LoginBonusPreset` |
| `DELETE` | `/api/v2/admin/chusan/login-bonus/presets/{id}` | Token | — | `{ status: string, id: number }` |
| `GET` | `/api/v2/admin/chusan/login-bonus/presets/{presetId}/entries` | Token | — | `LoginBonusEntry[]` |
| `POST` | `/api/v2/admin/chusan/login-bonus/presets/{presetId}/entries` | Token | JSON: `Omit<LoginBonusEntry, 'id' \| 'presetId'>` | `LoginBonusEntry` |
| `PUT` | `/api/v2/admin/chusan/login-bonus/entries/{id}` | Token | JSON: `Partial<Omit<LoginBonusEntry, 'id' \| 'presetId'>>` | `LoginBonusEntry` |
| `DELETE` | `/api/v2/admin/chusan/login-bonus/entries/{id}` | Token | — | `{ status: string, id: number }` |
| `GET` | `/api/v2/admin/chusan/unlock-challenge` | Token | — | `UnlockChallengeRow[]` |
| `POST` | `/api/v2/admin/chusan/unlock-challenge` | Token | JSON: `Omit<UnlockChallengeRow, 'id'>` | `UnlockChallengeRow` |
| `PUT` | `/api/v2/admin/chusan/unlock-challenge/{id}` | Token | JSON: `Partial<UnlockChallengeRow>` | `UnlockChallengeRow` |
| `DELETE` | `/api/v2/admin/chusan/unlock-challenge/{id}` | Token | — | `{ status: string, id: number }` |
| `GET` | `/api/v2/admin/chusan/music-ranking` | Token | Query: `type?`, `enable?` | `Chu3RankingEntry[]` |
| `GET` | `/api/v2/admin/chusan/music-ranking/{id}` | Token | — | `Chu3RankingEntry` |
| `POST` | `/api/v2/admin/chusan/music-ranking` | Token | JSON: `{ musicId, point?, type?, sortOrder?, enable? }` | `Chu3RankingEntry` |
| `POST` / `PUT` | `/api/v2/admin/chusan/music-ranking/{id}` | Token | JSON: `Partial<Chu3RankingWrite>` | `Chu3RankingEntry` |
| `POST` | `/api/v2/admin/chusan/music-ranking/{id}/delete` (or `DELETE /{id}`) | Token | — | `{ status: string, id: number }` |
| `POST` / `DELETE` | `/api/v2/admin/chusan/music-ranking/clear-all` | Token | Query: `type?` | `{ status: string, id?: number }` |

#### O.N.G.E.K.I. Admin (Events & Music Ranking)
```ts
type OngekiEventEntry = { id: number; type: number; startDate: string; endDate: string; enable: boolean }
type OngekiRankingEntry = { id: number; musicId: number; point: number; userName: string | null; type: number; sortOrder: number; enable: boolean }
```
| Method | Path | Auth | Query / Body | Response |
| --- | --- | --- | --- | --- |
| `GET` | `/api/v2/admin/ongeki/events` | Token | Query: `enable?` | `OngekiEventEntry[]` |
| `GET` | `/api/v2/admin/ongeki/events/{id}` | Token | — | `OngekiEventEntry` |
| `POST` | `/api/v2/admin/ongeki/events` | Token | JSON: `Partial<OngekiEventEntry>` | `OngekiEventEntry` |
| `PUT` | `/api/v2/admin/ongeki/events/{id}` | Token | JSON: `Partial<Omit<OngekiEventEntry, 'id'>>` | `OngekiEventEntry` |
| `DELETE` | `/api/v2/admin/ongeki/events/{id}` | Token | — | `{ status: string, id: number }` |
| `GET` | `/api/v2/admin/ongeki/events/unscheduled-ids` | Token | — | `number[]` |
| `GET` | `/api/v2/admin/ongeki/music-ranking` | Token | Query: `type?`, `enable?` | `OngekiRankingEntry[]` |
| `GET` | `/api/v2/admin/ongeki/music-ranking/{id}` | Token | — | `OngekiRankingEntry` |
| `POST` | `/api/v2/admin/ongeki/music-ranking` | Token | JSON: `{ musicId, point?, userName?, type?, sortOrder?, enable? }` | `OngekiRankingEntry` |
| `POST` / `PUT` | `/api/v2/admin/ongeki/music-ranking/{id}` | Token | JSON: `Partial<OngekiRankingWrite>` | `OngekiRankingEntry` |
| `POST` | `/api/v2/admin/ongeki/music-ranking/{id}/delete` (or `DELETE /{id}`) | Token | — | `{ status: string, id: number }` |
| `POST` / `DELETE` | `/api/v2/admin/ongeki/music-ranking/clear-all` | Token | Query: `type?` | `{ status: string, id?: number }` |

---

### 6B. SorutoDX Admin (`/api/sdx/admin/*`) — All require `Authorization: Bearer <jwt>`

#### RBAC, Guard, Dashboard & Audit
```ts
type SdxAdminMe = { auId: number; username: string; displayName?: string; role: string; permissions: string[] }
type SdxRoleAssignment = { auId: number; username: string; displayName?: string; role: string; permissions: string[]; grantedBy?: number; grantedByName?: string; createdAt: string; updatedAt: string }
type SdxRolesResp = { roles: SdxRoleAssignment[]; presets: Record<string, string[]>; permissions: string[] }
type SdxDashboardResp = {
  service: { name: string; startedAt: string; uptimeSeconds: number; goVersion: string; goroutines: number };
  database: { healthy: boolean; pool?: { maxOpenConnections: number; openConnections: number; inUse: number; idle: number; waitCount: number; waitDurationMs: number; maxIdleClosed: number; maxIdleTimeClosed: number; maxLifetimeClosed: number } };
  counts: Record<string, number>;
  games: { module: string; calls?: number; errors?: number; apis?: { api: string; calls: number; errors: number; p50_ms?: number; p99_ms?: number }[] }[];
  recentAudit: { id: number; actorName: string; action: string; targetType: string; targetId: string; createdAt: string }[];
  recentErrors: { module: string; api?: string; errors: number; calls?: number; p99Ms?: number }[];
  metricsPath: string;
}
type SdxAuditItem = { id: number; actorAuId: number; actorName: string; action: string; targetType: string; targetId: string; before?: unknown; after?: unknown; reason?: string; ip: string; createdAt: string }
```
| Method | Path | Query / Body | Response |
| --- | --- | --- | --- |
| `GET` | `/api/sdx/admin/me` | — | `SdxAdminMe` |
| `GET` | `/api/sdx/admin/roles` | — | `SdxRolesResp` |
| `POST` | `/api/sdx/admin/roles` | JSON: `{ auId?: number, username?: string, role: string }` | `SdxRoleAssignment` |
| `PUT` | `/api/sdx/admin/roles/{auId}` | JSON: `{ role: string }` | `SdxRoleAssignment` |
| `DELETE` | `/api/sdx/admin/roles/{auId}` | — | `unknown` |
| `POST` | `/api/sdx/admin/confirm` | JSON: `{ action: string, target?: string }` | `{ confirmToken: string, expiresAt: string, ttlSeconds: number }` |
| `GET` | `/api/sdx/admin/dashboard` | — | `SdxDashboardResp` |
| `GET` | `/api/sdx/admin/audit` | Query: `actor?`, `action?`, `targetType?`, `targetId?`, `from?`, `to?`, `page?`, `size?` | `PaginatedResp<SdxAuditItem>` |
| `POST` | `/api/sdx/admin/config/reload` | JSON: `{ reason?: string }` (+ `X-SDX-Reason`) | `{ status: string, reloadedAt: string }` |

#### Users & Cards (sdx)
```ts
type SdxSanction = {
  id: number; auId: number; kind: 'account_ban' | 'warn' | 'forced_rename' | 'force_rename' | 'upload_ban' | string;
  reason: string; expiresAt?: string; active: boolean; expired?: boolean; appealed: boolean;
  issuedBy: number; issuerName?: string; revokedBy?: number; revokedAt?: string; createdAt: string;
}
type SdxAdminUserSummary = {
  auId: number; username: string; email: string; emailConfirmed: boolean; displayName: string;
  country: string; region: string; lastLogin: number; regTime: number; ghostCardId: number;
  role?: string; banned: boolean; banReason?: string; cardCount: number;
}
type SdxAdminUserDetail = {
  user: {
    auId: number; username: string; email: string; emailConfirmed: boolean; displayName: string;
    country: string; region: string; lastLogin: number; regTime: number;
    profileLocation: string; profileBio: string; profilePicture: string; ghostCardId: number;
    optOutLeaderboard: boolean; canModifyKeychips: boolean; hideCountry: boolean; displayCandidates: boolean;
    banned: boolean; banReason?: string;
  };
  role?: string;
  cards: { id: number; extId: number; luid: string; isGhost: boolean; rankingBanned: boolean; status: number; registerTime?: string; accessTime?: string }[];
  keychips: { id: number; keychipId: string }[];
  games: Record<string, Record<string, unknown>>;
  sanctions: SdxSanction[];
  onlineSessions: { token: string; gameId: string; lastUse: string }[];
  arcades: { arcadeId: number; name: string; role: string }[];
}
type SdxCardSummary = {
  id: number; extId: number; luid: string; netUserId?: number | null; username: string;
  isGhost: boolean; rankingBanned: boolean; status: number; registerTime?: string; accessTime?: string;
}
type SdxCardDetail = {
  card: SdxCardSummary;
  meta?: { accessCode: string; portalState: number; companyCode: number; relationId1: number; relationId2: number; hasAuthKey: boolean; isOfficialCode: boolean; updatedAt: string } | null;
  aliases: { id: number; aliasType: string; aliasValue: string; accessCode: string; companyCode: number; dfc: number; isOfficialCode: boolean; source: string; createdAt: string; updatedAt: string }[];
  timestamps: { game: string; updatedAt: string }[];
}
```
| Method | Path | Query / Body | Response |
| --- | --- | --- | --- |
| `GET` | `/api/sdx/admin/users` | Query: `q?`, `page?`, `size?` | `PaginatedResp<SdxAdminUserSummary>` |
| `GET` | `/api/sdx/admin/users/{auId}` | — | `SdxAdminUserDetail` |
| `POST` | `/api/sdx/admin/users/{auId}/ban` | JSON: `{ kind?, reason, permanent?, durationHours?, durationDays?, expiresAt? }` (+ `X-SDX-Reason`) | `unknown` |
| `POST` | `/api/sdx/admin/users/{auId}/unban` | JSON: `{ kind?, sanctionId?, reason? }` (+ `X-SDX-Reason`) | `unknown` |
| `POST` | `/api/sdx/admin/users/{auId}/kick` | JSON: `{ includeWeb?, reason? }` (+ `X-SDX-Reason`) | `unknown` |
| `DELETE` | `/api/sdx/admin/users/{auId}` | JSON: `DangerGuard` (+ headers) | `unknown` |
| `POST` | `/api/sdx/admin/users/mass-ban` | JSON: `{ auIds: number[], kind?, expiresAt?, durationHours?, durationDays? } & DangerGuard` | `unknown` |
| `POST` | `/api/sdx/admin/users/mass-kick` | JSON: `{ auIds?: number[], all?: boolean, includeWeb?: boolean } & DangerGuard` | `unknown` |
| `GET` | `/api/sdx/admin/cards` | Query: `q?`, `page?`, `size?` | `PaginatedResp<SdxCardSummary>` |
| `GET` | `/api/sdx/admin/cards/{cardId}` | — | `SdxCardDetail` |
| `POST` | `/api/sdx/admin/cards/{cardId}/unbind` | JSON: `{ reason }` (+ `X-SDX-Reason`) | `unknown` |
| `POST` | `/api/sdx/admin/cards/{cardId}/rebind` | JSON: `{ auId?, username?, reason? }` (+ `X-SDX-Reason`) | `unknown` |
| `POST` | `/api/sdx/admin/cards/{cardId}/ban` | JSON: `{ rankingBanned: boolean, reason? }` (+ `X-SDX-Reason`) | `unknown` |
| `POST` | `/api/sdx/admin/cards/{cardId}/status` | JSON: `{ status?: number, isGhost?: boolean, reason? }` (+ `X-SDX-Reason`) | `unknown` |

#### Sessions & Keychips (sdx)
```ts
type SdxSessionItem = {
  token: string; auId?: number | null; username?: string; gameId?: string;
  lastUse: string; lastUseMs: number; online: boolean;
  machineId?: number | null; serial?: string; arcadeId?: number | null; arcadeName?: string;
}
type SdxKeychipItem = {
  id: number; auId: number; username: string; keychipId: string; online: boolean;
  machineId?: number; arcadeId?: number; arcadeName?: string; enabled?: boolean; otaEnable?: boolean;
  lastSeen?: string; lastIp?: string; lastGame?: string; lastVer?: string;
}
```
| Method | Path | Query / Body | Response |
| --- | --- | --- | --- |
| `GET` | `/api/sdx/admin/sessions` | Query: `q?`, `gameId?`, `activeMinutes?`, `page?`, `size?` | `PaginatedResp<SdxSessionItem>` |
| `DELETE` | `/api/sdx/admin/sessions/{token}` | JSON: `{ reason }` (+ `X-SDX-Reason`) | `unknown` |
| `POST` | `/api/sdx/admin/sessions/mass-kick` | JSON: `{ gameId?: string } & DangerGuard` | `unknown` |
| `GET` | `/api/sdx/admin/keychips` | Query: `q?`, `auId?`, `page?`, `size?` | `PaginatedResp<SdxKeychipItem>` |
| `POST` | `/api/sdx/admin/keychips` | JSON: `{ keychipId, auId?, username?, reason? }` (+ `X-SDX-Reason`) | `unknown` |
| `DELETE` | `/api/sdx/admin/keychips/{id}` | JSON: `DangerGuard` (+ headers) | `unknown` |

#### Arcades & Place Policies (sdx)
```ts
type SdxAdminArcadeItem = SdxArcade & { machineCount?: number; memberCount?: number }
type SdxPlacePoliciesResp = {
  policy: { requireMachine: boolean; checkIp: boolean; strictIp: boolean };
  defaults: { placeId: string; placeName: string; country: string; region0: string; regionNames?: string[] };
  persistedOverrides: Record<string, string>;
}
type SdxArcadeConflictsResp = {
  placeIdCollisions: { placeId: string; arcades: { arcadeId: number; name: string; placeIdOverride: string }[] }[];
  machineMismatches: { machineId: number; serial: string; arcadeId: number; arcadeName: string; arcadeIp: string; gameId: string; lastGame: string; lastIp: string; ownerAuId?: number | null; ownerName: string; issues: string[] }[];
  totalIssues: number;
}
```
| Method | Path | Query / Body | Response |
| --- | --- | --- | --- |
| `GET` | `/api/sdx/admin/arcade` | Query: `q?`, `country?`, `regionId?`, `page?`, `size?` | `PaginatedResp<SdxAdminArcadeItem>` |
| `GET` | `/api/sdx/admin/arcade/{id}` | — | `SdxArcade` |
| `POST` | `/api/sdx/admin/arcade` | JSON: `ArcadeWritePayload` | `SdxArcade` |
| `PUT` | `/api/sdx/admin/arcade/{id}` | JSON: `Partial<ArcadeWritePayload>` | `SdxArcade` |
| `POST` | `/api/sdx/admin/arcade/{id}/place-id` | JSON: `{ placeIdOverride: string, reason?: string }` (+ `X-SDX-Reason`) | `unknown` |
| `DELETE` | `/api/sdx/admin/arcade/{id}` | Query: `force` (bool); JSON: `{ force: boolean } & DangerGuard` | `unknown` |
| `POST` | `/api/sdx/admin/arcade/{arcadeId}/machines` | JSON: `MachineWritePayload` | `SdxMachine` |
| `POST` | `/api/sdx/admin/machines/{mid}/move` | JSON: `{ targetArcadeId: number, reason?: string }` (+ `X-SDX-Reason`) | `unknown` |
| `DELETE` | `/api/sdx/admin/machines/{mid}` | JSON: `DangerGuard` (+ headers) | `unknown` |
| `POST` | `/api/sdx/admin/arcade/{arcadeId}/member` | JSON: `{ auId?: number, username?: string, role: string, reason?: string }` (+ `X-SDX-Reason`) | `unknown` |
| `DELETE` | `/api/sdx/admin/arcade/{arcadeId}/member/{auId}` | — | `unknown` |
| `GET` | `/api/sdx/admin/arcade/conflicts` | — | `SdxArcadeConflictsResp` |
| `GET` | `/api/sdx/admin/arcade/policies` | — | `SdxPlacePoliciesResp` |
| `PUT` | `/api/sdx/admin/arcade/policies` | JSON: `{ requireMachine?, checkIp?, strictIp?, placeId?, placeName?, country?, region0?, reason? }` (+ `X-SDX-Reason`) | `unknown` |
| `POST` | `/api/sdx/admin/arcade/import` | JSON: `{ fromKeychips?, dryRun?, arcades?, reason? }` (+ `X-SDX-Reason`) | `{ dryRun: boolean, fromKeychips?: boolean, createdArcades: number, createdMachines: number }` |

#### Moderation Admin (sdx)
```ts
type SdxModerationItem = {
  id: number; kind: string; targetId: string; auId?: number | null;
  content: string; originalContent?: string; provider: string; reason?: string;
  status: 'pending' | 'approved' | 'rejected' | 'warned' | 'banned' | string;
  reviewerAuId?: number | null; reviewedAt?: string | null; createdAt: string; updatedAt: string; reportCount: number;
}
type SdxModerationReport = { id: number; kind: string; targetId: string; reporterAuId: number; reason: string; createdAt: string }
type SdxAppeal = {
  id: number; sanctionId: number; auId: number; reason: string; status: 'pending' | 'approved' | 'rejected' | string;
  moderationItemId?: number | null; createdAt: string; updatedAt: string; sanction?: SdxSanction | null;
}
```
| Method | Path | Query / Body | Response |
| --- | --- | --- | --- |
| `GET` | `/api/sdx/admin/moderation/queue` | Query: `status?`, `kind?`, `sort?` (`asc`\|`desc`), `page?`, `size?` | `PaginatedResp<SdxModerationItem>` |
| `GET` | `/api/sdx/admin/moderation/items/{id}` | — | `SdxModerationItem & { reports: SdxModerationReport[] }` |
| `POST` | `/api/sdx/admin/moderation/items/{id}/decide` | JSON: `{ action: 'approve' \| 'reject' \| 'warn' \| 'ban', reason?, sanctionKind?, durationHours?, durationDays?, expiresAt? }` (+ `X-SDX-Reason`) | `unknown` |
| `POST` | `/api/sdx/admin/moderation/reload` | — | `{ status: string, keywordsCount: number, providers: string[] }` |
| `GET` | `/api/sdx/admin/moderation/sanctions` | Query: `auId?`, `kind?`, `active?`, `page?`, `size?` | `PaginatedResp<SdxSanction>` |
| `POST` | `/api/sdx/admin/moderation/sanctions` | JSON: `{ auId: number, kind: string, reason: string, durationHours?, durationDays?, expiresAt? }` (+ `X-SDX-Reason`) | `unknown` |
| `DELETE` | `/api/sdx/admin/moderation/sanctions/{id}` | JSON: `{ reason }` (+ `X-SDX-Reason`) | `unknown` |
| `GET` | `/api/sdx/admin/moderation/appeals` | Query: `status?`, `auId?`, `page?`, `size?` | `PaginatedResp<SdxAppeal>` |
| `POST` | `/api/sdx/admin/moderation/appeals/{id}/decide` | JSON: `{ action: 'approve' \| 'reject', reason?: string }` (+ `X-SDX-Reason`) | `unknown` |

## 7. Player profile (`/api/sdx/profile/*`, SorutoDX)

With `features.sorutoSdx` the profile page (`/u/:username`) reads only these routes; against plain AquaDX it falls back to `/api/v2` (`trend`, `recent`, `user-summary`, `user-detail`, `user-music-from-list`) and keeps the customization in localStorage.

```ts
type Visibility = 'public' | 'self' | 'hidden'
type ProfileCustomization = {
  version: 1; banner: 'plain' | 'image' /* plain = theme colour; retired preset names read as plain */; bannerImage?: string // https URL or data:image/* (≤ 1.5 MB)
  accent: string | null /* #rrggbb */; about: string /* ≤ 300 */
  pinned: Record<GameId, { musicId: number; level: number }[]> /* ≤ 4 */
  visibility: Record<'stats' | 'records' | 'pinned' | 'trend' | 'heatmap' | 'best' | 'completion' | 'timeline', Visibility>
}
```

| Route | Notes |
| --- | --- |
| `GET /api/sdx/profile/customization?username=` | Owner gets the document as saved; everyone else sees non-public sections as `hidden`, and favourites / pins of hidden sections are emptied. |
| `POST /api/sdx/profile/customization` (token, JSON body) | Saves the caller's own document. 400 with a plain-text message on invalid values; the intro goes through the name checker. |
| `GET\|POST /api/sdx/profile/{game}?username=` (optional token; body = music id array) | `{ owner, customization, summary?, trend?, recent?, detail?, userMusic?, activity? }`. Each field is dropped unless the viewer may see a section that uses it (`trend` keeps only `plays` when only the heatmap / records are visible; `userMusic` holds only pinned charts when only pins are visible). `recent` is the latest 300 plays; `activity` = `{ totalPlays, bestPlay }` aggregated from every play; `detail` holds only the avatar ids (`iconId`, `characterId`, `cardId`). |

`/api/v2` is not filtered (it must stay AquaDX-compatible), so the privacy settings protect the profile page, not the raw v2 endpoints.
