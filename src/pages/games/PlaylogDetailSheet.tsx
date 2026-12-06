/* eslint-disable react-refresh/only-export-components */
import {
  Bell,
  Clock,
  Cpu,
  Flame,
  Hash,
  MapPin,
  ShieldAlert,
  Sparkles,
  Zap,
} from 'lucide-react'
import type { GenericGamePlaylog, MusicMeta } from '@/api/types'
import type { GameId } from '@/lib/config'
import { cn } from '@/lib/cn'
import { fmtAccuracy, fmtDateTime, fmtNumber, fmtRating } from '@/lib/format'
import { gameGeneration } from '@/lib/gameVersions'
import { useI18n } from '@/lib/i18n'
import { Badge, Sheet } from '@/components/ui'
import {
  DifficultyBadge,
  MusicJacket,
  chu3ScoreRankLabel,
  mai2ComboLabel,
  mai2ScoreRankLabel,
  mai2SyncLabel,
  rankTone,
} from './shared'

export function calcDxStars(dx?: number, maxDx?: number): number {
  if (dx == null || maxDx == null || maxDx <= 0) return 0
  const pct = dx / maxDx
  if (pct >= 0.97) return 5
  if (pct >= 0.95) return 4
  if (pct >= 0.93) return 3
  if (pct >= 0.9) return 2
  if (pct >= 0.85) return 1
  return 0
}

export function calcOngekiRank(score: number): string {
  if (score >= 1007500) return 'SSS+'
  if (score >= 1000000) return 'SSS'
  if (score >= 990000) return 'SS'
  if (score >= 970000) return 'S'
  if (score >= 940000) return 'AAA'
  if (score >= 900000) return 'AA'
  if (score >= 850000) return 'A'
  if (score >= 750000) return 'BBB'
  return 'B'
}

export function calcWaccaRank(score: number): string {
  if (score >= 990000) return 'MASTER'
  if (score >= 980000) return 'SSS+'
  if (score >= 970000) return 'SSS'
  if (score >= 950000) return 'SS+'
  if (score >= 930000) return 'SS'
  if (score >= 900000) return 'S+'
  if (score >= 850000) return 'S'
  if (score >= 800000) return 'AAA'
  return 'AA'
}

export function playlogRankLabel(game: GameId, log: GenericGamePlaylog): string {
  if (game === 'mai2') {
    if (log.scoreRank != null) return mai2ScoreRankLabel(log.scoreRank)
    const pct = log.achievement > 1000 ? log.achievement / 10000 : log.achievement
    if (pct >= 100.5) return 'SSS+'
    if (pct >= 100.0) return 'SSS'
    if (pct >= 99.5) return 'SS+'
    if (pct >= 99.0) return 'SS'
    if (pct >= 98.0) return 'S+'
    if (pct >= 97.0) return 'S'
    if (pct >= 94.0) return 'AAA'
    return 'AA'
  }
  if (game === 'chu3') {
    if (log.scoreRank != null) return chu3ScoreRankLabel(log.scoreRank)
    const s = log.score ?? log.achievement
    if (s >= 1009000) return 'SSS+'
    if (s >= 1007500) return 'SSS'
    if (s >= 1005000) return 'SS+'
    if (s >= 1000000) return 'SS'
    if (s >= 990000) return 'S+'
    if (s >= 975000) return 'S'
    return 'AAA'
  }
  if (game === 'ongeki') {
    return calcOngekiRank(log.techScore ?? log.achievement)
  }
  return calcWaccaRank(log.score ?? log.achievement)
}

export function fmtRatingDelta(game: GameId, delta: number): string {
  const sign = delta > 0 ? '+' : ''
  if (game === 'chu3' || game === 'ongeki') {
    return `${sign}${(delta / 100).toFixed(2)}`
  }
  return `${sign}${delta}`
}

function fmtNoteRate(val: number): string {
  const pct = val > 100 ? val / 100 : val
  return `${pct.toFixed(2)}%`
}

function fmtOverDamage(val: number): string {
  const pct = val > 1000 ? val / 100 : val
  return `${pct.toFixed(2)}%`
}

/**
 * Compact inline judge summary chips shown directly on each playlog row.
 */
export function PlaylogInlineJudges({
  game,
  log,
}: {
  game: GameId
  log: GenericGamePlaylog
}) {
  if (game === 'chu3') {
    const jc = (log.judgeHeaven ?? 0) + (log.judgeCritical ?? 0)
    const hasData = log.judgeHeaven != null || log.judgeCritical != null || log.judgeJustice != null
    if (!hasData) return null
    return (
      <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono tabular-nums">
        <span className="inline-flex items-center gap-1 rounded bg-amber-500/10 px-1.5 py-0.5 text-amber-600 dark:text-amber-400">
          <span className="text-[9px] font-semibold opacity-75">JC</span>
          {fmtNumber(jc)}
        </span>
        <span className="inline-flex items-center gap-1 rounded bg-sky-500/10 px-1.5 py-0.5 text-sky-600 dark:text-sky-400">
          <span className="text-[9px] font-semibold opacity-75">J</span>
          {fmtNumber(log.judgeJustice ?? 0)}
        </span>
        <span
          className={cn(
            'inline-flex items-center gap-1 rounded px-1.5 py-0.5',
            (log.judgeAttack ?? 0) > 0
              ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
              : 'bg-surface-subtle text-fg-subtle',
          )}
        >
          <span className="text-[9px] font-semibold opacity-75">A</span>
          {fmtNumber(log.judgeAttack ?? 0)}
        </span>
        <span
          className={cn(
            'inline-flex items-center gap-1 rounded px-1.5 py-0.5',
            (log.judgeGuilty ?? 0) > 0
              ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400'
              : 'bg-surface-subtle text-fg-subtle',
          )}
        >
          <span className="text-[9px] font-semibold opacity-75">M</span>
          {fmtNumber(log.judgeGuilty ?? 0)}
        </span>
      </div>
    )
  }

  if (game === 'mai2') {
    const hasMatrix = log.tapCriticalPerfect != null || log.tapPerfect != null
    const dxStars = calcDxStars(log.deluxscore, log.maxDeluxscore)
    if (!hasMatrix && log.deluxscore == null) return null

    const crit =
      (log.tapCriticalPerfect ?? 0) +
      (log.holdCriticalPerfect ?? 0) +
      (log.slideCriticalPerfect ?? 0) +
      (log.touchCriticalPerfect ?? 0) +
      (log.breakCriticalPerfect ?? 0)
    const perf =
      (log.tapPerfect ?? 0) +
      (log.holdPerfect ?? 0) +
      (log.slidePerfect ?? 0) +
      (log.touchPerfect ?? 0) +
      (log.breakPerfect ?? 0)
    const great =
      (log.tapGreat ?? 0) +
      (log.holdGreat ?? 0) +
      (log.slideGreat ?? 0) +
      (log.touchGreat ?? 0) +
      (log.breakGreat ?? 0)
    const good =
      (log.tapGood ?? 0) +
      (log.holdGood ?? 0) +
      (log.slideGood ?? 0) +
      (log.touchGood ?? 0) +
      (log.breakGood ?? 0)
    const miss =
      (log.tapMiss ?? 0) +
      (log.holdMiss ?? 0) +
      (log.slideMiss ?? 0) +
      (log.touchMiss ?? 0) +
      (log.breakMiss ?? 0)

    return (
      <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono tabular-nums">
        {hasMatrix ? (
          <>
            <span className="inline-flex items-center gap-1 rounded bg-amber-500/10 px-1.5 py-0.5 text-amber-600 dark:text-amber-400">
              <span className="text-[9px] font-semibold opacity-75">CP</span>
              {fmtNumber(crit)}
            </span>
            <span className="inline-flex items-center gap-1 rounded bg-yellow-500/10 px-1.5 py-0.5 text-yellow-600 dark:text-yellow-400">
              <span className="text-[9px] font-semibold opacity-75">P</span>
              {fmtNumber(perf)}
            </span>
            <span
              className={cn(
                'inline-flex items-center gap-1 rounded px-1.5 py-0.5',
                great > 0 ? 'bg-pink-500/10 text-pink-600 dark:text-pink-400' : 'bg-surface-subtle text-fg-subtle',
              )}
            >
              <span className="text-[9px] font-semibold opacity-75">GR</span>
              {fmtNumber(great)}
            </span>
            {good > 0 ? (
              <span className="inline-flex items-center gap-1 rounded bg-emerald-500/10 px-1.5 py-0.5 text-emerald-600 dark:text-emerald-400">
                <span className="text-[9px] font-semibold opacity-75">GD</span>
                {fmtNumber(good)}
              </span>
            ) : null}
            <span
              className={cn(
                'inline-flex items-center gap-1 rounded px-1.5 py-0.5',
                miss > 0 ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400' : 'bg-surface-subtle text-fg-subtle',
              )}
            >
              <span className="text-[9px] font-semibold opacity-75">M</span>
              {fmtNumber(miss)}
            </span>
          </>
        ) : null}
        {dxStars > 0 ? (
          <span className="inline-flex items-center gap-0.5 rounded bg-amber-500/15 px-1.5 py-0.5 text-amber-600 dark:text-amber-400 font-semibold">
            ✦{dxStars}
          </span>
        ) : null}
      </div>
    )
  }

  if (game === 'ongeki') {
    const hasData = log.judgeCriticalBreak != null || log.judgeBreak != null
    if (!hasData && log.bellCount == null) return null
    return (
      <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono tabular-nums">
        {hasData ? (
          <>
            <span className="inline-flex items-center gap-1 rounded bg-amber-500/10 px-1.5 py-0.5 text-amber-600 dark:text-amber-400">
              <span className="text-[9px] font-semibold opacity-75">CB</span>
              {fmtNumber(log.judgeCriticalBreak ?? 0)}
            </span>
            <span className="inline-flex items-center gap-1 rounded bg-rose-500/10 px-1.5 py-0.5 text-rose-600 dark:text-rose-400">
              <span className="text-[9px] font-semibold opacity-75">B</span>
              {fmtNumber(log.judgeBreak ?? 0)}
            </span>
            <span
              className={cn(
                'inline-flex items-center gap-1 rounded px-1.5 py-0.5',
                (log.judgeHit ?? 0) > 0
                  ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                  : 'bg-surface-subtle text-fg-subtle',
              )}
            >
              <span className="text-[9px] font-semibold opacity-75">H</span>
              {fmtNumber(log.judgeHit ?? 0)}
            </span>
            <span
              className={cn(
                'inline-flex items-center gap-1 rounded px-1.5 py-0.5',
                (log.judgeMiss ?? 0) > 0
                  ? 'bg-zinc-500/15 text-fg'
                  : 'bg-surface-subtle text-fg-subtle',
              )}
            >
              <span className="text-[9px] font-semibold opacity-75">M</span>
              {fmtNumber(log.judgeMiss ?? 0)}
            </span>
          </>
        ) : null}
        {log.bellCount != null && log.totalBellCount != null ? (
          <span
            className={cn(
              'inline-flex items-center gap-1 rounded px-1.5 py-0.5',
              log.isFullBell
                ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                : 'bg-surface-subtle text-fg-muted',
            )}
          >
            <Bell className="h-2.5 w-2.5" />
            {log.bellCount}/{log.totalBellCount}
          </span>
        ) : null}
      </div>
    )
  }

  if (game === 'wacca') {
    const hasData = log.judgeMarvelous != null || log.judgeGreat != null
    if (!hasData) return null
    return (
      <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono tabular-nums">
        <span className="inline-flex items-center gap-1 rounded bg-amber-500/10 px-1.5 py-0.5 text-amber-600 dark:text-amber-400">
          <span className="text-[9px] font-semibold opacity-75">MV</span>
          {fmtNumber(log.judgeMarvelous ?? 0)}
        </span>
        <span className="inline-flex items-center gap-1 rounded bg-pink-500/10 px-1.5 py-0.5 text-pink-600 dark:text-pink-400">
          <span className="text-[9px] font-semibold opacity-75">GR</span>
          {fmtNumber(log.judgeGreat ?? 0)}
        </span>
        <span
          className={cn(
            'inline-flex items-center gap-1 rounded px-1.5 py-0.5',
            (log.judgeGood ?? 0) > 0
              ? 'bg-sky-500/10 text-sky-600 dark:text-sky-400'
              : 'bg-surface-subtle text-fg-subtle',
          )}
        >
          <span className="text-[9px] font-semibold opacity-75">GD</span>
          {fmtNumber(log.judgeGood ?? 0)}
        </span>
        <span
          className={cn(
            'inline-flex items-center gap-1 rounded px-1.5 py-0.5',
            (log.judgeMiss ?? 0) > 0
              ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400'
              : 'bg-surface-subtle text-fg-subtle',
          )}
        >
          <span className="text-[9px] font-semibold opacity-75">M</span>
          {fmtNumber(log.judgeMiss ?? 0)}
        </span>
      </div>
    )
  }

  return null
}

/**
 * Badges for clear / sync / full bell / new record shown on both row and sheet.
 */
export function PlaylogStatusBadges({
  game,
  log,
}: {
  game: GameId
  log: GenericGamePlaylog
}) {
  const rank = playlogRankLabel(game, log)
  const maiCombo = game === 'mai2' && log.comboStatus ? mai2ComboLabel(log.comboStatus) : null
  const maiSync = game === 'mai2' && log.syncStatus ? mai2SyncLabel(log.syncStatus) : null
  const isNew = Boolean(log.isNewRecord || log.isTechNewRecord)

  return (
    <div className="flex flex-wrap items-center gap-1">
      <Badge tone={rankTone(rank)} mono>
        {rank}
      </Badge>
      {maiCombo ? (
        <Badge tone={maiCombo.startsWith('AP') ? 'warning' : 'success'} mono>
          {maiCombo}
        </Badge>
      ) : (
        <>
          {log.isAllPerfect ? <Badge tone="warning" mono>AP</Badge> : null}
          {log.isAllJustice ? <Badge tone="warning" mono>AJ</Badge> : null}
          {log.isAllBreak ? <Badge tone="warning" mono>AB</Badge> : null}
          {log.isFullCombo && !log.isAllPerfect && !log.isAllJustice && !log.isAllBreak ? (
            <Badge tone="success" mono>FC</Badge>
          ) : null}
        </>
      )}
      {maiSync ? <Badge tone="info" mono>{maiSync}</Badge> : null}
      {log.isFullBell ? <Badge tone="info" mono>FB</Badge> : null}
      {game === 'chu3' && log.fullChainKind === 2 ? <Badge tone="warning" mono>FC-P</Badge> : null}
      {game === 'chu3' && log.fullChainKind === 1 ? <Badge tone="info" mono>FC-G</Badge> : null}
      {isNew ? (
        <Badge tone="accent" mono>
          NEW
        </Badge>
      ) : null}
    </div>
  )
}

function JudgeProgressBar({
  label,
  value,
  total,
  barColor,
  labelColor,
}: {
  label: string
  value: number
  total: number
  barColor: string
  labelColor: string
}) {
  const pct = total > 0 ? (value / total) * 100 : 0
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-xs tabular-nums">
        <span className={cn('font-semibold tracking-wide text-[11px]', labelColor)}>{label}</span>
        <div className="flex items-center gap-2 font-mono">
          <span className="font-semibold text-fg">{fmtNumber(value)}</span>
          <span className="w-12 text-right text-[11px] text-fg-subtle">{pct.toFixed(1)}%</span>
        </div>
      </div>
      <div className="h-1.5 w-full rounded-full bg-surface-subtle overflow-hidden">
        <div
          className={cn('h-full rounded-full transition-all duration-300', barColor)}
          style={{ width: `${value > 0 ? Math.max(pct, 1.5) : 0}%` }}
        />
      </div>
    </div>
  )
}

function FastLateBar({ fast, late }: { fast: number; late: number }) {
  const { bi } = useI18n()
  const total = fast + late
  const fastPct = total > 0 ? (fast / total) * 100 : 50
  const latePct = total > 0 ? (late / total) * 100 : 50

  return (
    <div className="rounded-lg border border-border bg-surface p-3.5 space-y-2.5">
      <div className="flex items-center justify-between text-xs">
        <span className="font-semibold text-fg">{bi('快慢判定', 'Timing (Fast / Late)')}</span>
        <span className="font-mono text-[11px] text-fg-subtle tabular-nums">
          {total === 0 ? bi('零偏差', 'Perfect Timing') : `${fmtNumber(total)} ${bi('偏移', 'offset')}`}
        </span>
      </div>
      <div className="flex h-2 w-full overflow-hidden rounded-full bg-surface-subtle">
        {total > 0 ? (
          <>
            <div className="h-full bg-sky-500 transition-all duration-300" style={{ width: `${fastPct}%` }} />
            <div className="h-full bg-rose-500 transition-all duration-300" style={{ width: `${latePct}%` }} />
          </>
        ) : (
          <div className="h-full w-full bg-emerald-500/40" />
        )}
      </div>
      <div className="flex items-center justify-between text-xs font-mono tabular-nums">
        <span className="inline-flex items-center gap-1.5 text-sky-600 dark:text-sky-400 font-medium">
          <span className="h-2 w-2 rounded-full bg-sky-500" />
          FAST {fmtNumber(fast)}
          {total > 0 ? <span className="text-fg-subtle">({fastPct.toFixed(0)}%)</span> : null}
        </span>
        <span className="inline-flex items-center gap-1.5 text-rose-600 dark:text-rose-400 font-medium">
          {total > 0 ? <span className="text-fg-subtle">({latePct.toFixed(0)}%)</span> : null}
          LATE {fmtNumber(late)}
          <span className="h-2 w-2 rounded-full bg-rose-500" />
        </span>
      </div>
    </div>
  )
}

function Chu3DetailBody({ log }: { log: GenericGamePlaylog }) {
  const { bi } = useI18n()
  const heaven = log.judgeHeaven ?? 0
  const crit = log.judgeCritical ?? 0
  const justice = log.judgeJustice ?? 0
  const attack = log.judgeAttack ?? 0
  const guilty = log.judgeGuilty ?? 0
  const total = Math.max(log.totalCombo ?? 0, heaven + crit + justice + attack + guilty)

  const noteRates = [
    { label: 'TAP', val: log.rateTap, color: 'bg-rose-500' },
    { label: 'HOLD', val: log.rateHold, color: 'bg-amber-500' },
    { label: 'SLIDE', val: log.rateSlide, color: 'bg-sky-500' },
    { label: 'AIR', val: log.rateAir, color: 'bg-emerald-500' },
    { label: 'FLICK', val: log.rateFlick, color: 'bg-purple-500' },
  ].filter((n) => n.val != null)

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-border bg-surface p-3.5 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-fg">{bi('判定详情', 'Judge Breakdown')}</span>
          <span className="text-[11px] font-mono text-fg-subtle tabular-nums">
            {bi('总音符', 'Notes')} {fmtNumber(total)}
          </span>
        </div>
        <div className="space-y-2.5">
          <JudgeProgressBar
            label="J-CRITICAL (HEAVEN)"
            value={heaven}
            total={total}
            barColor="bg-amber-400"
            labelColor="text-amber-600 dark:text-amber-400"
          />
          <JudgeProgressBar
            label="CRITICAL"
            value={crit}
            total={total}
            barColor="bg-yellow-500"
            labelColor="text-yellow-600 dark:text-yellow-400"
          />
          <JudgeProgressBar
            label="JUSTICE"
            value={justice}
            total={total}
            barColor="bg-sky-500"
            labelColor="text-sky-600 dark:text-sky-400"
          />
          <JudgeProgressBar
            label="ATTACK"
            value={attack}
            total={total}
            barColor="bg-emerald-500"
            labelColor="text-emerald-600 dark:text-emerald-400"
          />
          <JudgeProgressBar
            label="MISS"
            value={guilty}
            total={total}
            barColor="bg-rose-500"
            labelColor="text-rose-600 dark:text-rose-400"
          />
        </div>
      </div>

      {noteRates.length > 0 ? (
        <div className="rounded-lg border border-border bg-surface p-3.5 space-y-3">
          <div className="text-xs font-semibold text-fg">{bi('音符类型准确度', 'Note Type Accuracy')}</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {noteRates.map((n) => {
              const raw = Number(n.val ?? 0)
              const pct = raw > 100 ? raw / 100 : raw
              return (
                <div key={n.label} className="space-y-1">
                  <div className="flex items-center justify-between text-xs tabular-nums">
                    <span className="font-mono text-[11px] font-semibold text-fg-muted">{n.label}</span>
                    <span className="font-mono font-semibold text-fg">{fmtNoteRate(raw)}</span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-surface-subtle overflow-hidden">
                    <div className={cn('h-full rounded-full', n.color)} style={{ width: `${Math.min(100, pct)}%` }} />
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      ) : null}

      {log.skillId != null || log.skillName ? (
        <div className="rounded-lg border border-border bg-surface p-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="flex h-8 w-8 items-center justify-center rounded-md bg-surface-subtle text-fg-muted shrink-0">
              <Zap className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <div className="text-[11px] text-fg-subtle">{bi('使用技能', 'Skill')}</div>
              <div className="text-sm font-medium text-fg truncate">
                {log.skillName ?? `Skill #${log.skillId}`}
              </div>
            </div>
          </div>
          {log.skillLevel != null ? (
            <Badge tone="neutral" mono>
              Lv.{log.skillLevel}
            </Badge>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}

function Mai2DetailBody({ log }: { log: GenericGamePlaylog }) {
  const { bi } = useI18n()

  const rows = [
    {
      name: 'TAP',
      color: 'text-rose-600 dark:text-rose-400',
      cp: log.tapCriticalPerfect ?? 0,
      p: log.tapPerfect ?? 0,
      gr: log.tapGreat ?? 0,
      gd: log.tapGood ?? 0,
      m: log.tapMiss ?? 0,
    },
    {
      name: 'HOLD',
      color: 'text-amber-600 dark:text-amber-400',
      cp: log.holdCriticalPerfect ?? 0,
      p: log.holdPerfect ?? 0,
      gr: log.holdGreat ?? 0,
      gd: log.holdGood ?? 0,
      m: log.holdMiss ?? 0,
    },
    {
      name: 'SLIDE',
      color: 'text-sky-600 dark:text-sky-400',
      cp: log.slideCriticalPerfect ?? 0,
      p: log.slidePerfect ?? 0,
      gr: log.slideGreat ?? 0,
      gd: log.slideGood ?? 0,
      m: log.slideMiss ?? 0,
    },
    {
      name: 'TOUCH',
      color: 'text-emerald-600 dark:text-emerald-400',
      cp: log.touchCriticalPerfect ?? 0,
      p: log.touchPerfect ?? 0,
      gr: log.touchGreat ?? 0,
      gd: log.touchGood ?? 0,
      m: log.touchMiss ?? 0,
    },
    {
      name: 'BREAK',
      color: 'text-orange-600 dark:text-orange-400',
      cp: log.breakCriticalPerfect ?? 0,
      p: log.breakPerfect ?? 0,
      gr: log.breakGreat ?? 0,
      gd: log.breakGood ?? 0,
      m: log.breakMiss ?? 0,
    },
  ]

  const totals = rows.reduce(
    (acc, r) => ({
      cp: acc.cp + r.cp,
      p: acc.p + r.p,
      gr: acc.gr + r.gr,
      gd: acc.gd + r.gd,
      m: acc.m + r.m,
    }),
    { cp: 0, p: 0, gr: 0, gd: 0, m: 0 },
  )

  const dx = log.deluxscore ?? 0
  const maxDx = log.maxDeluxscore ?? 0
  const dxPct = maxDx > 0 ? (dx / maxDx) * 100 : 0
  const dxStars = calcDxStars(log.deluxscore, log.maxDeluxscore)

  return (
    <div className="space-y-4">
      {/* 5x5 Judge Matrix */}
      <div className="rounded-lg border border-border bg-surface overflow-hidden">
        <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-border bg-surface-subtle/40">
          <span className="text-xs font-semibold text-fg">{bi('5×5 判定矩阵', '5×5 Judge Matrix')}</span>
          <span className="text-[11px] font-mono text-fg-subtle tabular-nums">
            {fmtNumber(totals.cp + totals.p + totals.gr + totals.gd + totals.m)} {bi('音符', 'notes')}
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs font-mono tabular-nums">
            <thead>
              <tr className="border-b border-border bg-surface-subtle/20 text-[10px]">
                <th className="py-2 pl-3.5 pr-2 text-left font-semibold text-fg-subtle">TYPE</th>
                <th className="py-2 px-2 text-right font-semibold text-amber-600 dark:text-amber-400">C-PERF</th>
                <th className="py-2 px-2 text-right font-semibold text-yellow-600 dark:text-yellow-400">PERF</th>
                <th className="py-2 px-2 text-right font-semibold text-pink-600 dark:text-pink-400">GREAT</th>
                <th className="py-2 px-2 text-right font-semibold text-emerald-600 dark:text-emerald-400">GOOD</th>
                <th className="py-2 pl-2 pr-3.5 text-right font-semibold text-rose-600 dark:text-rose-400">MISS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {rows.map((r) => (
                <tr key={r.name} className="hover:bg-surface-subtle/30 transition-colors">
                  <td className={cn('py-2 pl-3.5 pr-2 font-semibold text-[11px]', r.color)}>{r.name}</td>
                  <td className={cn('py-2 px-2 text-right', r.cp > 0 ? 'text-fg font-medium' : 'text-fg-subtle/40')}>
                    {fmtNumber(r.cp)}
                  </td>
                  <td className={cn('py-2 px-2 text-right', r.p > 0 ? 'text-fg' : 'text-fg-subtle/40')}>
                    {fmtNumber(r.p)}
                  </td>
                  <td
                    className={cn(
                      'py-2 px-2 text-right',
                      r.gr > 0 ? 'text-pink-600 dark:text-pink-400 font-medium' : 'text-fg-subtle/40',
                    )}
                  >
                    {fmtNumber(r.gr)}
                  </td>
                  <td
                    className={cn(
                      'py-2 px-2 text-right',
                      r.gd > 0 ? 'text-emerald-600 dark:text-emerald-400 font-medium' : 'text-fg-subtle/40',
                    )}
                  >
                    {fmtNumber(r.gd)}
                  </td>
                  <td
                    className={cn(
                      'py-2 pl-2 pr-3.5 text-right',
                      r.m > 0 ? 'text-rose-600 dark:text-rose-400 font-semibold' : 'text-fg-subtle/40',
                    )}
                  >
                    {fmtNumber(r.m)}
                  </td>
                </tr>
              ))}
              <tr className="bg-surface-subtle/50 font-semibold">
                <td className="py-2 pl-3.5 pr-2 text-[11px] text-fg">TOTAL</td>
                <td className="py-2 px-2 text-right text-amber-600 dark:text-amber-400">{fmtNumber(totals.cp)}</td>
                <td className="py-2 px-2 text-right text-yellow-600 dark:text-yellow-400">{fmtNumber(totals.p)}</td>
                <td className="py-2 px-2 text-right text-pink-600 dark:text-pink-400">{fmtNumber(totals.gr)}</td>
                <td className="py-2 px-2 text-right text-emerald-600 dark:text-emerald-400">{fmtNumber(totals.gd)}</td>
                <td className="py-2 pl-2 pr-3.5 text-right text-rose-600 dark:text-rose-400">{fmtNumber(totals.m)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* DX Score & Stars */}
      {log.deluxscore != null ? (
        <div className="rounded-lg border border-border bg-surface p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-fg">DX Score</span>
            <div className="flex items-center gap-1.5">
              <div className="flex items-center gap-0.5 text-xs">
                {[1, 2, 3, 4, 5].map((star) => (
                  <span
                    key={star}
                    className={cn(
                      star <= dxStars
                        ? dxStars >= 5
                          ? 'text-amber-400'
                          : dxStars >= 3
                            ? 'text-orange-400'
                            : 'text-emerald-500'
                        : 'text-border-strong',
                    )}
                  >
                    ✦
                  </span>
                ))}
              </div>
              {dxStars > 0 ? (
                <Badge tone={dxStars >= 4 ? 'warning' : 'success'} mono>
                  ✦{dxStars}
                </Badge>
              ) : null}
            </div>
          </div>
          <div className="h-1.5 w-full rounded-full bg-surface-subtle overflow-hidden">
            <div
              className="h-full rounded-full bg-amber-400 transition-all duration-300"
              style={{ width: `${Math.min(100, dxPct)}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-xs font-mono tabular-nums">
            <span className="font-semibold text-fg">
              {fmtNumber(dx)} <span className="font-normal text-fg-subtle">/ {fmtNumber(maxDx)}</span>
            </span>
            <span className="text-fg-muted">{dxPct.toFixed(2)}%</span>
          </div>
        </div>
      ) : null}

      {log.fastCount != null || log.lateCount != null ? (
        <FastLateBar fast={log.fastCount ?? 0} late={log.lateCount ?? 0} />
      ) : null}
    </div>
  )
}

function OngekiDetailBody({ log }: { log: GenericGamePlaylog }) {
  const { bi } = useI18n()
  const cb = log.judgeCriticalBreak ?? 0
  const brk = log.judgeBreak ?? 0
  const hit = log.judgeHit ?? 0
  const miss = log.judgeMiss ?? 0
  const total = Math.max(log.totalCombo ?? 0, cb + brk + hit + miss)

  const ptPct =
    log.platinumScore != null && log.maxPlatinumScore
      ? (log.platinumScore / log.maxPlatinumScore) * 100
      : null

  return (
    <div className="space-y-4">
      {/* Tech / Battle / Platinum Score Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <div className="rounded-lg border border-border bg-surface p-3">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] font-medium text-fg-subtle">TECH SCORE</span>
            {log.isTechNewRecord ? <Badge tone="accent" mono>NEW</Badge> : null}
          </div>
          <div className="mt-1 text-base font-mono font-semibold tabular-nums text-fg">
            {fmtNumber(log.techScore ?? log.achievement)}
          </div>
          <div className="mt-0.5 text-[11px] font-mono text-fg-muted">
            {calcOngekiRank(log.techScore ?? log.achievement)}
          </div>
        </div>

        <div className="rounded-lg border border-border bg-surface p-3">
          <div className="text-[11px] font-medium text-fg-subtle">BATTLE SCORE</div>
          <div className="mt-1 text-base font-mono font-semibold tabular-nums text-fg">
            {fmtNumber(log.battleScore)}
          </div>
          {log.overDamage != null ? (
            <div className="mt-0.5 text-[11px] font-mono text-rose-600 dark:text-rose-400">
              OD {fmtOverDamage(log.overDamage)}
            </div>
          ) : null}
        </div>

        <div className="rounded-lg border border-border bg-surface p-3">
          <div className="text-[11px] font-medium text-fg-subtle">PLATINUM</div>
          <div className="mt-1 text-base font-mono font-semibold tabular-nums text-fg">
            {fmtNumber(log.platinumScore)}
          </div>
          {ptPct != null ? (
            <div className="mt-0.5 text-[11px] font-mono text-fg-muted">
              / {fmtNumber(log.maxPlatinumScore)} ({ptPct.toFixed(1)}%)
            </div>
          ) : null}
        </div>
      </div>

      {/* Judge Breakdown */}
      <div className="rounded-lg border border-border bg-surface p-3.5 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-fg">{bi('判定详情', 'Judge Breakdown')}</span>
          <span className="text-[11px] font-mono text-fg-subtle tabular-nums">
            {bi('总音符', 'Notes')} {fmtNumber(total)}
          </span>
        </div>
        <div className="space-y-2.5">
          <JudgeProgressBar
            label="CRITICAL BREAK"
            value={cb}
            total={total}
            barColor="bg-amber-400"
            labelColor="text-amber-600 dark:text-amber-400"
          />
          <JudgeProgressBar
            label="BREAK"
            value={brk}
            total={total}
            barColor="bg-rose-500"
            labelColor="text-rose-600 dark:text-rose-400"
          />
          <JudgeProgressBar
            label="HIT"
            value={hit}
            total={total}
            barColor="bg-emerald-500"
            labelColor="text-emerald-600 dark:text-emerald-400"
          />
          <JudgeProgressBar
            label="MISS"
            value={miss}
            total={total}
            barColor="bg-zinc-500"
            labelColor="text-fg-muted"
          />
        </div>
      </div>

      {/* Bell / Damage / Over Damage */}
      <div className="grid grid-cols-3 gap-2.5">
        <div className="rounded-lg border border-border bg-surface p-3">
          <div className="flex items-center gap-1.5 text-[11px] text-fg-subtle">
            <Bell className="h-3 w-3 text-amber-500" />
            <span>BELL</span>
          </div>
          <div className="mt-1 text-sm font-mono font-semibold tabular-nums text-fg">
            {log.bellCount != null ? `${log.bellCount}/${log.totalBellCount ?? '?'}` : '—'}
          </div>
          {log.isFullBell ? (
            <div className="mt-0.5 text-[10px] font-mono font-semibold text-amber-600 dark:text-amber-400">
              FULL BELL
            </div>
          ) : null}
        </div>

        <div className="rounded-lg border border-border bg-surface p-3">
          <div className="flex items-center gap-1.5 text-[11px] text-fg-subtle">
            <ShieldAlert className="h-3 w-3 text-rose-500" />
            <span>DAMAGE</span>
          </div>
          <div
            className={cn(
              'mt-1 text-sm font-mono font-semibold tabular-nums',
              (log.damageCount ?? 0) === 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400',
            )}
          >
            {log.damageCount ?? 0}
          </div>
          {(log.damageCount ?? 0) === 0 ? (
            <div className="mt-0.5 text-[10px] font-mono font-semibold text-emerald-600 dark:text-emerald-400">
              NO DAMAGE
            </div>
          ) : null}
        </div>

        <div className="rounded-lg border border-border bg-surface p-3">
          <div className="flex items-center gap-1.5 text-[11px] text-fg-subtle">
            <Flame className="h-3 w-3 text-orange-500" />
            <span>OVER DMG</span>
          </div>
          <div className="mt-1 text-sm font-mono font-semibold tabular-nums text-fg">
            {log.overDamage != null ? fmtOverDamage(log.overDamage) : '—'}
          </div>
        </div>
      </div>
    </div>
  )
}

function WaccaDetailBody({ log }: { log: GenericGamePlaylog }) {
  const { bi } = useI18n()
  const mv = log.judgeMarvelous ?? 0
  const gr = log.judgeGreat ?? 0
  const gd = log.judgeGood ?? 0
  const miss = log.judgeMiss ?? 0
  const total = Math.max(log.totalCombo ?? 0, mv + gr + gd + miss)

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-border bg-surface p-3.5 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-fg">{bi('判定详情', 'Judge Breakdown')}</span>
          <span className="text-[11px] font-mono text-fg-subtle tabular-nums">
            {bi('总音符', 'Notes')} {fmtNumber(total)}
          </span>
        </div>
        <div className="space-y-2.5">
          <JudgeProgressBar
            label="MARVELOUS"
            value={mv}
            total={total}
            barColor="bg-amber-400"
            labelColor="text-amber-600 dark:text-amber-400"
          />
          <JudgeProgressBar
            label="GREAT"
            value={gr}
            total={total}
            barColor="bg-pink-500"
            labelColor="text-pink-600 dark:text-pink-400"
          />
          <JudgeProgressBar
            label="GOOD"
            value={gd}
            total={total}
            barColor="bg-sky-500"
            labelColor="text-sky-600 dark:text-sky-400"
          />
          <JudgeProgressBar
            label="MISS"
            value={miss}
            total={total}
            barColor="bg-rose-500"
            labelColor="text-rose-600 dark:text-rose-400"
          />
        </div>
      </div>

      {log.fastCount != null || log.lateCount != null ? (
        <FastLateBar fast={log.fastCount ?? 0} late={log.lateCount ?? 0} />
      ) : null}
    </div>
  )
}

export function PlaylogDetailSheet({
  open,
  onClose,
  game,
  log,
  musicMeta,
}: {
  open: boolean
  onClose: () => void
  game: GameId
  log: GenericGamePlaylog | null
  musicMeta?: MusicMeta
}) {
  const { bi } = useI18n()

  if (!log) {
    return (
      <Sheet open={false} onClose={onClose} title="" width="lg">
        <div />
      </Sheet>
    )
  }

  const chartLv = musicMeta?.notes?.[log.level]?.lv
  const delta = (log.afterRating ?? 0) - (log.beforeRating ?? 0)

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={musicMeta?.name ?? `Music #${log.musicId}`}
      subtitle={musicMeta?.artist ?? `ID ${log.musicId}`}
      width="lg"
    >
      <div className="space-y-5">
        {/* Hero Summary */}
        <div className="flex items-start gap-3.5 rounded-lg border border-border bg-surface p-3.5">
          <MusicJacket musicId={log.musicId} game={game} meta={musicMeta} size="lg" />
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <DifficultyBadge game={game} level={log.level} chartLv={chartLv} />
              <PlaylogStatusBadges game={game} log={log} />
            </div>

            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div className="text-2xl font-mono font-bold tracking-tight tabular-nums text-fg">
                {fmtAccuracy(game, log.achievement)}
              </div>
              <div className="flex items-center gap-1.5 text-xs font-mono tabular-nums">
                <span className="text-fg-subtle">{fmtRating(game, log.beforeRating)}</span>
                <span className="text-fg-subtle">→</span>
                <span className="font-semibold text-fg">{fmtRating(game, log.afterRating)}</span>
                {delta !== 0 ? (
                  <span
                    className={cn(
                      'rounded px-1.5 py-0.5 text-[11px] font-semibold',
                      delta > 0 ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400' : 'bg-rose-500/10 text-rose-600 dark:text-rose-400',
                    )}
                  >
                    {fmtRatingDelta(game, delta)}
                  </span>
                ) : null}
              </div>
            </div>
          </div>
        </div>

        {/* Play Metadata Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
          <div className="rounded-md border border-border bg-surface-subtle/40 px-2.5 py-2">
            <div className="flex items-center gap-1 text-[10px] text-fg-subtle">
              <Sparkles className="h-3 w-3" />
              <span>COMBO</span>
            </div>
            <div className="mt-0.5 font-mono font-semibold tabular-nums text-fg">
              {fmtNumber(log.maxCombo)}
              {log.totalCombo ? <span className="font-normal text-fg-subtle">/{fmtNumber(log.totalCombo)}</span> : null}
            </div>
          </div>

          <div className="rounded-md border border-border bg-surface-subtle/40 px-2.5 py-2">
            <div className="flex items-center gap-1 text-[10px] text-fg-subtle">
              <Clock className="h-3 w-3" />
              <span>{bi('时间', 'TIME')}</span>
            </div>
            <div className="mt-0.5 font-mono text-[11px] font-medium tabular-nums text-fg truncate">
              {fmtDateTime(log.playDate)}
            </div>
          </div>

          <div className="rounded-md border border-border bg-surface-subtle/40 px-2.5 py-2">
            <div className="flex items-center gap-1 text-[10px] text-fg-subtle">
              <MapPin className="h-3 w-3" />
              <span>{bi('机厅', 'ARCADE')}</span>
            </div>
            <div className="mt-0.5 text-[11px] font-medium text-fg truncate">
              {log.placeName ?? '—'}
            </div>
          </div>

          <div className="rounded-md border border-border bg-surface-subtle/40 px-2.5 py-2">
            <div className="flex items-center gap-1 text-[10px] text-fg-subtle">
              {log.romVersion ? <Cpu className="h-3 w-3" /> : <Hash className="h-3 w-3" />}
              <span>{bi('版本 / 曲目', 'VER / TRK')}</span>
            </div>
            <div className="mt-0.5 truncate text-[11px] font-medium text-fg" title={log.romVersion || undefined}>
              {log.romVersion ? (gameGeneration(game, log.romVersion) ?? `v${log.romVersion}`) : '—'}
              {log.track != null ? <span className="ml-2 font-mono tabular-nums">T{log.track}</span> : null}
            </div>
          </div>
        </div>

        {/* Game-Specific Judge Breakdown */}
        {game === 'chu3' ? <Chu3DetailBody log={log} /> : null}
        {game === 'mai2' ? <Mai2DetailBody log={log} /> : null}
        {game === 'ongeki' ? <OngekiDetailBody log={log} /> : null}
        {game === 'wacca' ? <WaccaDetailBody log={log} /> : null}
      </div>
    </Sheet>
  )
}
