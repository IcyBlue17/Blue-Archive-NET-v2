import { useRef } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, Cpu, Globe, MapPin, Radio } from 'lucide-react'
import { apiSdx } from '@/api/client'
import type { SdxArcadePublic } from '@/api/types'
import { useI18n } from '@/lib/i18n'
import { CountryCode } from '@/components/CountryCode'
import { fmtRelative } from '@/lib/format'
import { usePageEnter } from '@/lib/motion'
import {
  Badge,
  Button,
  EmptyState,
  PageHeader,
  PageSkeleton,
  SectionHeader,
  Stat,
  StatGrid,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui'

export function ArcadePublicPage() {
  const { id } = useParams<{ id: string }>()
  const { bi, locale, t } = useI18n()
  const pageRef = useRef<HTMLDivElement>(null)

  const query = useQuery({
    queryKey: ['arcades', 'public', id],
    queryFn: () => apiSdx<SdxArcadePublic>(`/api/sdx/arcade/${id}/public`, { noAuth: true }),
    enabled: Boolean(id),
  })

  usePageEnter(pageRef, [query.isLoading, id])

  if (query.isLoading) return <PageSkeleton />

  const arcade = query.data
  if (!arcade) {
    return <EmptyState title={bi('未找到机厅', 'Arcade not found')} />
  }

  const offlineCount = Math.max(0, arcade.machineCount - arcade.onlineCount)

  return (
    <div ref={pageRef} className="space-y-6">
      <PageHeader
        title={arcade.name}
        badge={
          <div className="flex items-center gap-1.5">
            <Badge mono>#{arcade.placeId}</Badge>
            <CountryCode code={arcade.country} />
          </div>
        }
        actions={
          <Link to="/arcades">
            <Button variant="outline" size="sm">
              <ArrowLeft className="h-3.5 w-3.5" />
              {t('common.back')}
            </Button>
          </Link>
        }
      />

      <div className="flex flex-wrap items-center gap-4 text-xs text-fg-subtle">
        {arcade.regionName0 ? (
          <span className="inline-flex items-center gap-1">
            <MapPin className="h-3.5 w-3.5" />
            {[arcade.regionName0, arcade.regionName1].filter(Boolean).join(' ')}
          </span>
        ) : null}
        <span className="inline-flex items-center gap-1">
          <Globe className="h-3.5 w-3.5" />
          {arcade.timezone}
        </span>
      </div>

      <StatGrid>
        <Stat
          label={bi('机台总数', 'Machines')}
          value={arcade.machineCount}
          icon={<Cpu className="h-3.5 w-3.5" />}
        />
        <Stat
          label={t('common.online')}
          value={arcade.onlineCount}
          icon={<Radio className="h-3.5 w-3.5 text-success" />}
        />
        <Stat label={t('common.offline')} value={offlineCount} />
        <Stat label="Place ID" value={arcade.placeId} />
      </StatGrid>

      <section className="space-y-3">
        <SectionHeader title={bi('机台状态', 'Machine Status')} meta={arcade.machines.length} />
        {arcade.machines.length === 0 ? (
          <EmptyState title={bi('暂无机台', 'No machines')} />
        ) : (
          <Table>
            <TableHead>
              <TableRow>
                <TableHeader>{t('common.status')}</TableHeader>
                <TableHeader>Game ID</TableHeader>
                <TableHeader>{bi('主板', 'Board')}</TableHeader>
                <TableHeader className="text-right">{bi('最近在线', 'Last Seen')}</TableHeader>
              </TableRow>
            </TableHead>
            <TableBody>
              {arcade.machines.map((m) => (
                <TableRow key={m.id}>
                  <TableCell>
                    <span className="inline-flex items-center gap-1.5 text-xs">
                      <span
                        className={`h-2 w-2 rounded-full ${
                          m.online ? 'bg-success' : 'bg-fg-subtle/40'
                        }`}
                      />
                      {m.online ? t('common.online') : t('common.offline')}
                    </span>
                  </TableCell>
                  <TableCell className="font-mono text-xs font-medium">{m.gameId}</TableCell>
                  <TableCell className="text-xs text-fg-muted">{m.board || '—'}</TableCell>
                  <TableCell className="text-right text-xs text-fg-subtle tabular-nums">
                    {fmtRelative(m.lastSeen, locale)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </section>
    </div>
  )
}
