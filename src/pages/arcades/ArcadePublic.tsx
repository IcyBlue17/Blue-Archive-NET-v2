import { useQuery } from '@tanstack/react-query'
import { Link, useParams } from 'react-router-dom'
import { Buildings, DesktopTower } from '@phosphor-icons/react'
import {
  Alert,
  Badge,
  Button,
  PageHeader,
  ResponsiveTable,
  SectionCard,
  SkeletonBox,
  StatCard,
} from '@/components/ui'
import { BuildInfoFooter } from '@/components/layout/buildinfo'
import * as sdxPlace from '@/api/sdxPlace'
import { useAppTexts } from '@/content/texts'
import { useI18n } from '@/lib/i18n'
import { formatDateTimeMaybe } from '@/lib/format'
import { qk } from '@/lib/query'

export function ArcadePublicPage() {
  const { id } = useParams<{ id: string }>()
  const arcadeId = Number(id)
  const { locale } = useI18n()
  const loc = locale === 'en' ? 'en' : 'zh'
  const texts = useAppTexts()
  const t = texts.sdx.arcades

  const query = useQuery({
    queryKey: qk.arcadePublic(arcadeId),
    enabled: Number.isFinite(arcadeId) && arcadeId > 0,
    queryFn: () => sdxPlace.getArcadePublic(arcadeId),
  })

  const data = query.data

  return (
    <div className="bg-app-surface flex min-h-dvh flex-col">
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 sm:px-6">
        <div className="mb-4">
          <Link to="/home">
            <Button size="xs" variant="ghost">
              ← {texts.nav.home}
            </Button>
          </Link>
        </div>

        {query.isPending ? (
          <div className="space-y-4">
            <SkeletonBox className="h-12 w-64 rounded-lg" />
            <SkeletonBox className="h-48 w-full rounded-xl" />
          </div>
        ) : query.error || !data ? (
          <Alert
            tone="danger"
            description={query.error instanceof Error ? query.error.message : texts.common.error}
          />
        ) : (
          <div className="space-y-6">
            <PageHeader
              title={data.name}
              subtitle={
                <span className="inline-flex flex-wrap items-center gap-2 text-xs">
                  {data.nickname ? <span>{data.nickname} ·</span> : null}
                  <span className="font-mono">Place ID {data.placeId}</span>
                  <span>·</span>
                  <span>
                    {[data.regionName0, data.regionName1, data.regionName2]
                      .filter(Boolean)
                      .join(' / ') || `${data.country} #${data.regionId}`}
                  </span>
                  <span>·</span>
                  <span className="font-mono">{data.timezone}</span>
                </span>
              }
            />

            <div className="grid gap-3 sm:grid-cols-3">
              <StatCard
                label={t.onlineCabinets}
                value={data.onlineCount}
                tone="success"
                icon={<DesktopTower className="size-4" />}
              />
              <StatCard
                label={t.totalCabinets}
                value={data.machineCount}
                icon={<Buildings className="size-4" />}
              />
              <StatCard
                label={t.placeId}
                value={data.placeId}
                tone="accent"
              />
            </div>

            <SectionCard title={t.machinesTab} padding="none">
              <ResponsiveTable
                className="border-0 rounded-none"
                rowKey={(m) => m.id}
                dataSource={data.machines}
                emptyText={t.noMachines}
                columns={[
                  {
                    title: 'ALL.Net ID',
                    dataIndex: 'id',
                    key: 'id',
                    render: (v) => <span className="font-mono text-xs tabular-nums">#{String(v)}</span>,
                  },
                  {
                    title: t.gameId,
                    dataIndex: 'gameId',
                    key: 'gameId',
                    render: (v) => <span className="font-mono text-xs">{String(v || '—')}</span>,
                  },
                  {
                    title: t.board,
                    dataIndex: 'board',
                    key: 'board',
                    render: (v) => <span className="text-xs">{String(v || '—')}</span>,
                  },
                  {
                    title: texts.linkCard.status,
                    key: 'online',
                    render: (_, m) => (
                      <Badge tone={m.online ? 'success' : 'neutral'} dot>
                        {m.online ? t.online : t.offline}
                      </Badge>
                    ),
                  },
                  {
                    title: t.lastSeen,
                    key: 'lastSeen',
                    render: (_, m) => (
                      <span className="font-mono text-xs tabular-nums">
                        {m.lastSeen ? formatDateTimeMaybe(m.lastSeen, loc) : '—'}
                      </span>
                    ),
                  },
                ]}
              />
            </SectionCard>
          </div>
        )}
      </main>
      <BuildInfoFooter className="mx-auto w-full max-w-4xl px-6 pb-6" />
    </div>
  )
}
