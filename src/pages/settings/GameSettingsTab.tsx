import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { SlidersHorizontal } from 'lucide-react'
import { apiV2, ApiError } from '@/api/client'
import type { GameOption } from '@/api/types'
import { useI18n } from '@/lib/i18n'
import { Badge, Button, EmptyState, Input, PageSkeleton, SectionHeader, Switch, toast } from '@/components/ui'

export function GameSettingsTab() {
  const { bi, t } = useI18n()
  const qc = useQueryClient()
  const [drafts, setDrafts] = useState<Record<string, string>>({})

  const settingsQuery = useQuery({
    queryKey: ['settings', 'global-game'],
    queryFn: () => apiV2<GameOption[]>('/api/v2/settings/get'),
  })

  const setMutation = useMutation({
    mutationFn: ({ key, value }: { key: string; value: string }) =>
      apiV2('/api/v2/settings/set', { query: { key, value } }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['settings', 'global-game'] })
      toast.success(bi('已保存', 'Saved'))
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : bi('保存失败', 'Save failed'))
    },
  })

  const grouped = useMemo(() => {
    const map = new Map<string, GameOption[]>()
    for (const item of settingsQuery.data ?? []) {
      const g = item.game || 'general'
      const arr = map.get(g) ?? []
      arr.push(item)
      map.set(g, arr)
    }
    return Array.from(map.entries())
  }, [settingsQuery.data])

  if (settingsQuery.isLoading) return <PageSkeleton />

  if (grouped.length === 0) {
    return (
      <EmptyState
        icon={<SlidersHorizontal className="h-5 w-5" />}
        title={t('common.empty')}
      />
    )
  }

  return (
    <div className="space-y-6 max-w-2xl">
      {grouped.map(([game, items]) => (
        <section key={game} className="space-y-2.5">
          <SectionHeader title={game.toUpperCase()} meta={items.length} />
          <div className="divide-y divide-border rounded-lg border border-border bg-surface">
            {items.map((opt) => {
              const isBool = opt.type === 'boolean' || typeof opt.value === 'boolean'
              const currentDraft = drafts[opt.key] ?? String(opt.value ?? '')
              return (
                <div
                  key={opt.key}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-mono text-xs text-fg truncate">{opt.key}</span>
                    <Badge tone="neutral">{opt.type}</Badge>
                  </div>

                  {isBool ? (
                    <Switch
                      checked={Boolean(opt.value)}
                      onCheckedChange={(v) =>
                        setMutation.mutate({ key: opt.key, value: String(v) })
                      }
                    />
                  ) : (
                    <div className="flex items-center gap-1.5">
                      <Input
                        className="h-8 w-36 font-mono text-xs"
                        type={opt.type === 'number' ? 'number' : 'text'}
                        value={currentDraft}
                        onChange={(e) =>
                          setDrafts((prev) => ({ ...prev, [opt.key]: e.target.value }))
                        }
                      />
                      <Button
                        variant="outline"
                        size="xs"
                        loading={setMutation.isPending}
                        onClick={() =>
                          setMutation.mutate({ key: opt.key, value: currentDraft })
                        }
                      >
                        {t('common.save')}
                      </Button>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </section>
      ))}
    </div>
  )
}
