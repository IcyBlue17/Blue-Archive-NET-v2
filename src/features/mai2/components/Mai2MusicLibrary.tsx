import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { useQuery } from '@tanstack/react-query'
import {
  chartExists,
  chartRating,
  comboLabel,
  diffLabel,
  formatLv,
  playTime,
  rank,
  score,
  syncLabel,
} from "@/lib/mai2PlaylogView";
import { imgCross } from "@/lib/imgSign";
import { musicJacketUrl } from "@/lib/musicCover";
import { buildPageNumbers } from "@/lib/pagination";
import { getAppTexts } from "@/content/texts";
import * as gameApi from '@/api/game'
import { qk } from '@/lib/query'
import type {
  GamePlayRecord,
  Mai2ChartStats,
  Mai2MusicStatsSummary,
  Mai2UserMusicDetail,
} from "@/lib/types";
import type { MusicMetaLite } from "@/lib/scoring";
import { Button, Checkbox, Input, SectionCard, Select, SkeletonBox, Text } from '@/components/ui'
import { DifficultyBadge, RankText } from '@/components/ui/ScoreLabels'

const PAGE_SIZE = 12;
const DIFF_IDS = [0, 1, 2, 3, 4, 5] as const;

type SongRow = {
  musicId: number;
  meta: MusicMetaLite;
  bestMap: Map<number, Mai2UserMusicDetail>;
  bestPlayMap: Map<number, GamePlayRecord>;
  playCount: number;
  search: string;
};

function genreOf(meta: MusicMetaLite): string {
  return meta.genre?.trim() ?? "";
}

function versionOf(meta: MusicMetaLite): string {
  const m = meta as { addVersion?: string; versionKey?: string }
  return String(m.addVersion ?? m.versionKey ?? "").trim();
}

function orderedGenres(rows: SongRow[], ordered: string[]): string[] {
  const set = new Set<string>();
  rows.forEach((row) => {
    const g = genreOf(row.meta);
    if (g) set.add(g);
  });
  const extra = [...set].filter((one) => !ordered.includes(one)).sort();
  return [...ordered.filter((one) => set.has(one)), ...extra];
}

function orderedVersions(rows: SongRow[]): string[] {
  const set = new Set<string>();
  rows.forEach((row) => {
    const v = versionOf(row.meta);
    if (v) set.add(v);
  });
  return [...set].sort();
}

// Horizontal share bar for a {bucket: count} distribution; buckets with no rows are skipped.
function DistBar({
  title,
  dist,
  labels,
}: {
  title: string
  dist: Record<string, number>
  labels: (bucket: number) => string
}) {
  const entries = Object.entries(dist)
    .map(([k, v]) => ({ bucket: Number(k), count: Number(v) }))
    .filter((e) => Number.isFinite(e.bucket) && e.count > 0)
    .sort((a, b) => b.bucket - a.bucket)
  const total = entries.reduce((s, e) => s + e.count, 0)
  if (!entries.length || !total) return null
  return (
    <div>
      <div className="text-app-subtle text-xs">{title}</div>
      <div className="bg-app-recessed mt-1 flex h-3 overflow-hidden rounded-full">
        {entries.map((e) => (
          <div
            key={e.bucket}
            className="bg-app-brand"
            style={{ width: `${(e.count / total) * 100}%`, opacity: 0.45 + (0.55 * entries.indexOf(e)) / Math.max(1, entries.length - 1 || 1) }}
            title={`${labels(e.bucket)} ${e.count}`}
          />
        ))}
      </div>
      <div className="text-app-subtle mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs">
        {entries.map((e) => (
          <span key={e.bucket}>
            {labels(e.bucket)} {e.count}
          </span>
        ))}
      </div>
    </div>
  )
}

const mai2ScoreRankLabel = (bucket: number) => {
  // scoreRank is 1-based over the SSS+..D ladder (0 = no rank yet).
  const ladder = ['SSS+', 'SSS', 'SS+', 'SS', 'S+', 'S', 'AAA', 'AA', 'A', 'BBB', 'BB', 'B', 'C', 'D']
  return bucket >= 1 && bucket <= ladder.length ? ladder[bucket - 1] : `#${bucket}`
}

function NationwideSection({ stats, texts }: { stats: Mai2ChartStats | undefined; texts: ReturnType<typeof getAppTexts> }) {
  if (!stats) {
    return <Text className="text-app-subtle mt-3 block text-sm">{texts.mai2MusicLibrary.noData}</Text>
  }
  return (
    <div className="border-app-line mt-3 rounded-lg border p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Text tone="strong" className="text-sm font-semibold">{texts.mai2MusicLibrary.nationwide}</Text>
        {stats.myRank != null ? (
          <span className="rounded-full bg-app-fill px-2 py-0.5 text-xs text-app-brand">
            {texts.mai2MusicLibrary.myNationwideRank(stats.myRank)}
          </span>
        ) : null}
      </div>
      <div className="text-app-subtle mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-sm sm:grid-cols-4">
        <span>{texts.mai2MusicLibrary.plays}: {stats.plays}</span>
        <span>{texts.mai2MusicLibrary.nationwidePlayers(stats.players)}</span>
        <span>{texts.mai2MusicLibrary.avgAchievement}: {(stats.avgAchievement / 10000).toFixed(2)}%</span>
        <span>{texts.mai2MusicLibrary.bestScore}: {(stats.maxAchievement / 10000).toFixed(4)}%</span>
      </div>
      <div className="mt-3 space-y-3">
        <DistBar title={texts.mai2MusicLibrary.rankDist} dist={stats.scoreRanks} labels={mai2ScoreRankLabel} />
        <DistBar title={texts.mai2MusicLibrary.comboDist} dist={stats.comboStatuses} labels={comboLabel} />
        <DistBar title={texts.mai2MusicLibrary.syncDist} dist={stats.syncStatuses} labels={syncLabel} />
      </div>
      {stats.leaderboard.length ? (
        <div className="mt-3">
          <div className="text-app-subtle text-xs">{texts.mai2MusicLibrary.leaderboard}</div>
          <div className="mt-1 max-h-56 overflow-y-auto">
            <table className="w-full text-sm">
              <tbody>
                {stats.leaderboard.map((row) => {
                  const combo = comboLabel(row.comboStatus)
                  return (
                    <tr key={row.rank} className="border-app-line border-b last:border-0">
                      <td className="text-app-subtle w-10 py-1">#{row.rank}</td>
                      <td className="truncate py-1 pr-2">
                        {row.anonymous || !row.userName ? texts.mai2MusicLibrary.anonymous : row.userName}
                      </td>
                      <td className="py-1 pr-2 text-right font-semibold">
                        {(row.achievement / 10000).toFixed(4)}%
                      </td>
                      <td className="text-app-subtle w-24 py-1 text-right text-xs">
                        <RankText rank={rank(row.achievement)} />{combo ? ` ${combo}` : ''}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}
    </div>
  )
}

export function Mai2MusicLibrary({
  musicById,
  detailRows,
  records = [],
  loading = false,
  error = null,
  locale = "zh",
}: {
  musicById: Record<number, MusicMetaLite>;
  detailRows: Mai2UserMusicDetail[];
  records?: GamePlayRecord[];
  loading?: boolean;
  error?: string | null;
  locale?: "zh" | "en";
}) {
  const texts = getAppTexts(locale);
  const statsSummaryQuery = useQuery<Mai2MusicStatsSummary>({
    queryKey: qk.mai2MusicStatsSummary,
    queryFn: async () => gameApi.mai2MusicStatsSummary(),
  })
  const statsSummary = statsSummaryQuery.data ?? {}
  const [key, setKey] = useState("");
  const [onlyPlayed, setOnlyPlayed] = useState(false);
  const [genre, setGenre] = useState("");
  const [diff, setDiff] = useState("");
  const [version, setVersion] = useState("");
  const [page, setPage] = useState(1);
  const [pickMusicId, setPickMusicId] = useState<number | null>(null);
  const keySlow = useDeferredValue(key.trim().toLowerCase());

  const rows = useMemo(() => {
    const bestBySong = new Map<number, Map<number, Mai2UserMusicDetail>>();
    const bestPlayBySong = new Map<number, Map<number, GamePlayRecord>>();
    const countBySong = new Map<number, number>();

    for (const row of detailRows) {
      const musicId = Number(row.musicId);
      if (!Number.isFinite(musicId)) continue;
      const diffId = Math.max(0, Number(row.level ?? 0));
      const scoreNow = Number(row.achievement ?? 0);
      const bestMap =
        bestBySong.get(musicId) ?? new Map<number, Mai2UserMusicDetail>();
      const old = bestMap.get(diffId);
      const oldScore = Number(old?.achievement ?? -1);
      if (!old || scoreNow > oldScore) bestMap.set(diffId, row);
      bestBySong.set(musicId, bestMap);
      countBySong.set(
        musicId,
        (countBySong.get(musicId) ?? 0) + Number(row.playCount ?? 0),
      );
    }

    for (const row of records) {
      const musicId = Number(row.musicId);
      if (!Number.isFinite(musicId)) continue;
      const diffId = Math.max(0, Number(row.level ?? 0));
      const scoreNow = score(row);
      const bestMap =
        bestPlayBySong.get(musicId) ?? new Map<number, GamePlayRecord>();
      const old = bestMap.get(diffId);
      const oldScore = old ? score(old) : -1;
      const time = playTime(row);
      const oldTime = old ? playTime(old) : "";
      if (
        !old ||
        scoreNow > oldScore ||
        (scoreNow === oldScore && time > oldTime)
      ) {
        bestMap.set(diffId, row);
      }
      bestPlayBySong.set(musicId, bestMap);
    }

    return Object.entries(musicById)
      .map(([id, meta]) => {
        const musicId = parseInt(id, 10);
        const search =
          `${musicId} ${meta.name ?? ""} ${meta.composer ?? ""} ${versionOf(meta)}`.toLowerCase();
        return {
          musicId,
          meta,
          bestMap: bestBySong.get(musicId) ?? new Map<number, Mai2UserMusicDetail>(),
          bestPlayMap: bestPlayBySong.get(musicId) ?? new Map<number, GamePlayRecord>(),
          playCount: countBySong.get(musicId) ?? 0,
          search,
        } satisfies SongRow;
      })
      .sort((a, b) => a.musicId - b.musicId);
  }, [detailRows, musicById, records]);

  const filtered = useMemo(() => {
    return rows.filter((row) => {
      if (onlyPlayed && row.playCount <= 0) return false;
      if (genre && genreOf(row.meta) !== genre) return false;
      if (version && versionOf(row.meta) !== version) return false;
      if (diff && !chartExists(row.meta, Number(diff))) return false;
      if (!keySlow) return true;
      return row.search.includes(keySlow);
    });
  }, [diff, genre, keySlow, onlyPlayed, rows, version]);

  const genreList = useMemo(() => orderedGenres(rows, texts.mai2MusicLibrary.genreOrder), [rows, texts.mai2MusicLibrary.genreOrder]);
  const versionList = useMemo(() => orderedVersions(rows), [rows]);

  const totalPage = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const list = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const picked =
    filtered.find((row) => row.musicId === pickMusicId) ??
    filtered[0] ??
    null;
  const pickedDiffs = useMemo(() => {
    if (!picked) return [] as number[];
    const diffSet = new Set<number>();
    DIFF_IDS.forEach((idx) => {
      if (chartExists(picked.meta, idx) || picked.bestMap.has(idx)) diffSet.add(idx);
    });
    return [...diffSet].sort((a, b) => a - b);
  }, [picked]);

  useEffect(() => {
    setPage(1);
  }, [diff, genre, keySlow, onlyPlayed, version]);

  useEffect(() => {
    if (page > totalPage) setPage(totalPage);
  }, [page, totalPage]);

  useEffect(() => {
    if (!picked) {
      setPickMusicId(null);
      return;
    }
    if (pickMusicId !== picked.musicId) setPickMusicId(picked.musicId);
  }, [pickMusicId, picked]);

  const pickCover = picked ? musicJacketUrl("mai2", picked.musicId) : "";

  const statsQuery = useQuery({
    queryKey: picked ? qk.mai2MusicStats(picked.musicId) : ['mai2-music-stats', 'none'],
    enabled: picked != null,
    placeholderData: (old) => old,
    queryFn: async () => gameApi.mai2MusicStats(picked!.musicId),
  })
  const statsByLevel = useMemo(() => {
    const map = new Map<number, Mai2ChartStats>()
    statsQuery.data?.levels.forEach((lv) => map.set(lv.level, lv))
    return map
  }, [statsQuery.data])

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1.3fr)_minmax(320px,0.9fr)]">
      <SectionCard className="min-w-0">
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <h4 className="text-app-strong text-base font-semibold">{texts.mai2MusicLibrary.title}</h4>
            <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
              <Input
                size="sm"
                className="sm:w-48"
                value={key}
                onChange={(e) => setKey(e.target.value)}
                placeholder={texts.mai2MusicLibrary.searchPlaceholder}
              />
              <Select
                size="sm"
                className="sm:w-36"
                searchable={false}
                value={diff}
                onChange={(value) => setDiff(String(value ?? ""))}
                aria-label={texts.mai2MusicLibrary.diffFilter}
                options={[
                  { value: "", label: texts.mai2MusicLibrary.allDiffs },
                  ...DIFF_IDS.map((idx) => ({ value: String(idx), label: diffLabel(idx) })),
                ]}
              />
              <Select
                size="sm"
                className="sm:w-40"
                searchable={versionList.length > 10}
                value={version}
                onChange={(value) => setVersion(String(value ?? ""))}
                aria-label={texts.mai2MusicLibrary.versionFilter}
                options={[
                  { value: "", label: texts.mai2MusicLibrary.allVersions },
                  ...versionList.map((one) => ({ value: one, label: one })),
                ]}
              />
              <Select
                size="sm"
                className="sm:w-40"
                searchable={genreList.length > 10}
                value={genre}
                onChange={(value) => setGenre(String(value ?? ""))}
                aria-label={texts.mai2MusicLibrary.genreFilter}
                options={[
                  { value: "", label: texts.mai2MusicLibrary.allGenres },
                  ...genreList.map((one) => ({ value: one, label: one })),
                ]}
              />
              <Checkbox checked={onlyPlayed} onChange={setOnlyPlayed}>{texts.mai2MusicLibrary.onlyPlayed}</Checkbox>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              disabled={page <= 1}
              onClick={() => setPage((x) => Math.max(1, x - 1))}
            >
              {texts.common.previousPage}
            </Button>
            {buildPageNumbers(page, totalPage).map((n) => (
              <Button
                key={n}
                size="sm"
                variant={n === page ? "primary" : "outline"}
                onClick={() => setPage(n)}
              >
                {n}
              </Button>
            ))}
            <Button
              size="sm"
              variant="outline"
              disabled={page >= totalPage}
              onClick={() => setPage((x) => Math.min(totalPage, x + 1))}
            >
              {texts.common.nextPage}
            </Button>
          </div>
        </div>

        {error ? (
          <Text className="text-app-danger mt-4 block text-sm">
            {error}
          </Text>
        ) : null}

        <div className="mt-4 flex flex-col gap-3">
          {loading && !detailRows.length ? (
            Array.from({ length: 6 }).map((_, i) => (
              <SkeletonBox key={i} className="h-24 w-full rounded-xl" />
            ))
          ) : list.length ? (
            list.map((row) => {
              const cover = musicJacketUrl("mai2", row.musicId);
              const wide = statsSummary[String(row.musicId)];
              return (
                <button
                  key={row.musicId}
                  type="button"
                  onClick={() => setPickMusicId(row.musicId)}
                  className={`border-app-line cursor-pointer rounded-xl border p-3 text-left transition-colors ${
                    row.musicId === picked?.musicId
                      ? "border-app-brand/50 bg-app-tint"
                      : "bg-app-recessed hover:bg-app-fill"
                  }`}
                >
                  <div className="flex gap-3">
                    <img
                      src={cover}
                      crossOrigin={imgCross(cover)}
                      alt=""
                      width={60}
                      height={60}
                      loading="lazy"
                      decoding="async"
                      className="h-[60px] w-[60px] shrink-0 rounded-lg object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-app-subtle font-mono text-xs">
                          #{row.musicId}
                        </span>
                        {row.playCount > 0 ? (
                          <span className="rounded-full bg-app-fill px-2 py-0.5 text-xs text-app-brand tabular-nums">
                            {texts.mai2MusicLibrary.playCount(row.playCount)}
                          </span>
                        ) : null}
                        {wide ? (
                          <span className="text-app-subtle rounded-full bg-app-fill px-2 py-0.5 text-xs tabular-nums">
                            {texts.mai2MusicLibrary.nationwidePlays(wide.plays)}
                          </span>
                        ) : null}
                      </div>
                      <div className="mt-1 truncate text-base font-semibold">
                        {row.meta.name ?? texts.common.musicWithId(row.musicId)}
                      </div>
                      <div className="text-app-subtle mt-1 truncate text-sm">
                        {row.meta.composer || texts.mai2MusicLibrary.unknownComposer}
                      </div>
                      <div className="text-app-subtle mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs">
                        {versionOf(row.meta) ? <span>{versionOf(row.meta)}</span> : null}
                        {genreOf(row.meta) ? <span>{genreOf(row.meta)}</span> : null}
                      </div>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {DIFF_IDS.filter(
                          (idx) => chartExists(row.meta, idx) || row.bestMap.has(idx),
                        ).map((idx) => (
                          <DifficultyBadge
                            key={`${row.musicId}-${idx}`}
                            level={idx}
                            game="mai2"
                          >
                            {diffLabel(idx)} {formatLv(row.meta, idx)}
                          </DifficultyBadge>
                        ))}
                      </div>
                    </div>
                  </div>
                </button>
              );
            })
          ) : (
            <Text className="text-app-subtle py-6 text-center">
              {texts.mai2MusicLibrary.noMatches}
            </Text>
          )}
        </div>
      </SectionCard>

      <SectionCard className="min-w-0">
        {picked ? (
          <>
            <div className="flex gap-4">
              <img
                src={pickCover}
                crossOrigin={imgCross(pickCover)}
                alt=""
                width={112}
                height={112}
                className="h-28 w-28 shrink-0 rounded-xl object-cover"
              />
              <div className="min-w-0 flex-1">
                <div className="text-app-subtle font-mono text-xs">
                  #{picked.musicId}
                </div>
                <h4 className="text-app-strong mt-1 break-words text-lg font-semibold leading-snug">
                  {picked.meta.name ?? texts.common.musicWithId(picked.musicId)}
                </h4>
                <Text className="text-app-subtle mt-2 block text-sm">
                  {picked.meta.composer || texts.mai2MusicLibrary.unknownComposer}
                </Text>
                <div className="text-app-subtle mt-1 flex flex-wrap gap-x-3 gap-y-1 text-sm">
                  {versionOf(picked.meta) ? <span>{versionOf(picked.meta)}</span> : null}
                  {genreOf(picked.meta) ? <span>{genreOf(picked.meta)}</span> : null}
                </div>
                <div className="mt-3 flex flex-wrap gap-2 text-xs">
                  <span className="rounded-full bg-app-fill px-2 py-1">
                    {texts.mai2MusicLibrary.totalPlays(picked.playCount)}
                  </span>
                  {statsSummary[String(picked.musicId)] ? (
                    <span className="text-app-subtle rounded-full bg-app-fill px-2 py-1">
                      {texts.mai2MusicLibrary.nationwide}: {texts.mai2MusicLibrary.nationwidePlays(statsSummary[String(picked.musicId)].plays)} · {texts.mai2MusicLibrary.nationwidePlayers(statsSummary[String(picked.musicId)].players)}
                    </span>
                  ) : null}
                </div>
              </div>
            </div>

            <div className="mt-5 flex flex-col gap-3">
              {pickedDiffs.map((idx) => {
                const best = picked.bestMap.get(idx);
                const bestPlay = picked.bestPlayMap.get(idx);
                const scoreNow = Number(best?.achievement ?? 0);
                const chartRt = best
                  ? chartRating(picked.meta, idx, { achievement: scoreNow })
                  : "—";
                const combo = comboLabel(best?.comboStatus);
                const sync = syncLabel(best?.syncStatus);
                return (
                  <div
                    key={`${picked.musicId}-${idx}`}
                    className="border-app-line rounded-xl border p-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <DifficultyBadge level={idx} game="mai2">
                          {diffLabel(idx)}
                        </DifficultyBadge>
                        <div className="text-app-subtle mt-1 text-xs">
                          Lv {formatLv(picked.meta, idx)}
                        </div>
                      </div>
                      {best ? (
                        <div className="flex flex-wrap gap-2 text-xs">
                          {combo ? (
                            <span className="rounded-full bg-app-fill px-2 py-1 text-app-brand">
                              {combo}
                            </span>
                          ) : null}
                          {sync ? (
                            <span className="rounded-full bg-sky-500/15 px-2 py-1 text-sky-700 dark:text-sky-300">
                              {sync}
                            </span>
                          ) : null}
                        </div>
                      ) : null}
                    </div>
                    {best ? (
                      <div className="mt-3 space-y-2">
                        <div className="rounded-lg bg-app-recessed p-3">
                          <div className="grid grid-cols-[84px_1fr] gap-2 text-sm sm:grid-cols-[96px_1fr]">
                            <div className="text-app-subtle">{texts.mai2MusicLibrary.bestScore}</div>
                            <div className="font-semibold">
                              {(scoreNow / 10000).toFixed(4)}% · <RankText rank={rank(scoreNow)} />
                            </div>
                            <div className="text-app-subtle">{texts.mai2MusicLibrary.chartRating}</div>
                            <div className="font-semibold">{chartRt}</div>
                            <div className="text-app-subtle">{texts.mai2MusicLibrary.dxScore}</div>
                            <div>
                              {bestPlay?.deluxscore != null && bestPlay?.maxDeluxscore
                                ? `${bestPlay.deluxscore}/${bestPlay.maxDeluxscore}`
                                : best.deluxscoreMax ?? "—"}
                            </div>
                            <div className="text-app-subtle">{texts.mai2MusicLibrary.plays}</div>
                            <div>{best.playCount ?? 0}</div>
                            <div className="text-app-subtle">{texts.mai2MusicLibrary.maxCombo}</div>
                            <div>{bestPlay?.maxCombo ?? "—"}</div>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <Text className="text-app-subtle mt-3 text-sm">
                        {texts.mai2MusicLibrary.noRecord}
                      </Text>
                    )}
                    <NationwideSection stats={statsByLevel.get(idx)} texts={texts} />
                  </div>
                );
              })}
            </div>
          </>
        ) : (
          <Text className="text-app-subtle">{texts.mai2MusicLibrary.pickSong}</Text>
        )}
      </SectionCard>
    </div>
  );
}
