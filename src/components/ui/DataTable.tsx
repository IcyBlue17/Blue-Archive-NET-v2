import { Fragment, useMemo, useState, type ReactNode } from 'react'
import { CaretDown, CaretLeft, CaretRight } from '@phosphor-icons/react'
import { Checkbox } from '@/components/ui/Checkbox'
import { Button } from '@/components/ui/Button'
import { SkeletonBox } from '@/components/ui/Skeleton'
import { cn } from '@/components/ui/cn'
import { useI18n } from '@/lib/i18n'

export type ColumnDef<T extends object> = {
  key?: string
  title?: ReactNode
  dataIndex?: keyof T | string
  width?: number | string
  align?: 'left' | 'right' | 'center' | 'start' | 'end'
  fixed?: 'left' | 'right' | boolean
  className?: string
  render?: (value: never, row: T, index: number) => ReactNode
}

export type DataTableProps<T extends object> = {
  rowKey: keyof T | ((row: T, index: number) => string | number)
  dataSource: T[]
  columns: ColumnDef<T>[]
  loading?: boolean
  emptyText?: ReactNode
  pagination?:
    | false
    | {
        pageSize?: number
        hideOnSinglePage?: boolean
      }
  serverPagination?: {
    page: number
    pageSize: number
    total: number
    onPageChange: (page: number) => void
  }
  selectable?: boolean
  selectedKeys?: (string | number)[]
  onSelectionChange?: (keys: (string | number)[]) => void
  expandable?: {
    expandedRowKeys?: (string | number)[]
    expandedRowRender?: (row: T, index: number) => ReactNode
    showExpandColumn?: boolean
  }
  onRowClick?: (row: T) => void
  className?: string
}

function getRowKey<T extends object>(row: T, index: number, rowKey: DataTableProps<T>['rowKey']): string | number {
  if (typeof rowKey === 'function') return rowKey(row, index)
  const val = row[rowKey]
  return typeof val === 'string' || typeof val === 'number' ? val : index
}

function alignClass(align?: ColumnDef<object>['align']) {
  if (align === 'right' || align === 'end') return 'text-right'
  if (align === 'center') return 'text-center'
  return 'text-left'
}

export function DataTable<T extends object>({
  rowKey,
  dataSource,
  columns,
  loading = false,
  emptyText,
  pagination = false,
  serverPagination,
  selectable = false,
  selectedKeys = [],
  onSelectionChange,
  expandable,
  onRowClick,
  className,
}: DataTableProps<T>) {
  const { locale } = useI18n()
  const [clientPage, setClientPage] = useState(1)
  const [internalExpanded, setInternalExpanded] = useState<(string | number)[]>([])

  const pageSize = pagination && pagination.pageSize ? pagination.pageSize : 20
  const useClientPagination = pagination !== false && !serverPagination
  const totalClientPages = Math.max(1, Math.ceil(dataSource.length / pageSize))
  const safeClientPage = Math.min(clientPage, totalClientPages)

  const visibleRows = useMemo(() => {
    if (!useClientPagination) return dataSource
    const start = (safeClientPage - 1) * pageSize
    return dataSource.slice(start, start + pageSize)
  }, [dataSource, pageSize, safeClientPage, useClientPagination])

  const selectedSet = useMemo(() => new Set(selectedKeys), [selectedKeys])
  const visibleKeys = useMemo(
    () => visibleRows.map((row, idx) => getRowKey(row, idx, rowKey)),
    [visibleRows, rowKey],
  )
  const allChecked = visibleKeys.length > 0 && visibleKeys.every((k) => selectedSet.has(k))
  const someChecked = !allChecked && visibleKeys.some((k) => selectedSet.has(k))

  const showExpCol = Boolean(expandable?.expandedRowRender && expandable.showExpandColumn !== false)
  const expandedSet = useMemo(
    () => new Set(expandable?.expandedRowKeys ?? internalExpanded),
    [expandable?.expandedRowKeys, internalExpanded],
  )
  const totalCols = columns.length + (selectable ? 1 : 0) + (showExpCol ? 1 : 0)

  function toggleExpand(key: string | number) {
    setInternalExpanded((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key],
    )
  }

  const showClientPager =
    useClientPagination &&
    !(pagination && pagination.hideOnSinglePage && dataSource.length <= pageSize) &&
    dataSource.length > 0

  const showServerPager = serverPagination && serverPagination.total > serverPagination.pageSize

  const prevLabel = locale === 'en' ? 'Prev' : '上一页'
  const nextLabel = locale === 'en' ? 'Next' : '下一页'
  const defaultEmpty = locale === 'en' ? 'No records' : '暂无数据'

  return (
    <div className={cn('border-app-line bg-app-base overflow-hidden rounded-xl border', className)}>
      <div className="w-full overflow-x-auto">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-app-line bg-app-recessed/70 border-b">
              {showExpCol ? <th className="w-8 px-2 py-2.5" /> : null}
              {selectable ? (
                <th className="w-10 px-3 py-2.5 text-left">
                  <Checkbox
                    checked={allChecked ? true : someChecked ? 'indeterminate' : false}
                    aria-label="Select all rows"
                    onCheckedChange={(checked) => {
                      if (!onSelectionChange) return
                      if (checked) {
                        const merged = Array.from(new Set([...selectedKeys, ...visibleKeys]))
                        onSelectionChange(merged)
                      } else {
                        const vis = new Set(visibleKeys)
                        onSelectionChange(selectedKeys.filter((k) => !vis.has(k)))
                      }
                    }}
                  />
                </th>
              ) : null}
              {columns.map((col, idx) => (
                <th
                  key={col.key ?? String(col.dataIndex ?? idx)}
                  style={col.width ? { width: col.width } : undefined}
                  className={cn(
                    'text-app-subtle px-3 py-2.5 text-xs font-medium whitespace-nowrap',
                    alignClass(col.align),
                    col.className,
                  )}
                >
                  {col.title}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-app-line divide-y">
            {loading ? (
              Array.from({ length: 4 }).map((_, i) => (
                <tr key={`skel-${i}`}>
                  <td colSpan={totalCols} className="px-3 py-2.5">
                    <SkeletonBox className="h-5 w-full rounded-md" />
                  </td>
                </tr>
              ))
            ) : visibleRows.length === 0 ? (
              <tr>
                <td
                  colSpan={totalCols}
                  className="text-app-muted px-4 py-8 text-center text-xs"
                >
                  {emptyText ?? defaultEmpty}
                </td>
              </tr>
            ) : (
              visibleRows.map((row, rIdx) => {
                const key = getRowKey(row, rIdx, rowKey)
                const checked = selectedSet.has(key)
                const isExpanded = expandedSet.has(key) && Boolean(expandable?.expandedRowRender)
                return (
                  <Fragment key={key}>
                    <tr
                      onClick={onRowClick ? () => onRowClick(row) : undefined}
                      className={cn(
                        'transition-colors hover:bg-app-recessed/60',
                        checked && 'bg-app-tint/40',
                        onRowClick && 'cursor-pointer',
                      )}
                    >
                      {showExpCol ? (
                        <td
                          className="w-8 px-2 py-2.5"
                          onClick={(e) => {
                            e.stopPropagation()
                            toggleExpand(key)
                          }}
                        >
                          <button
                            type="button"
                            aria-expanded={isExpanded}
                            aria-label="Toggle row details"
                            className="text-app-muted hover:text-app-default flex size-6 cursor-pointer items-center justify-center rounded-md transition-colors hover:bg-app-fill"
                          >
                            <CaretDown
                              className={cn(
                                'size-3.5 transition-transform duration-150',
                                !isExpanded && '-rotate-90',
                              )}
                              weight="bold"
                            />
                          </button>
                        </td>
                      ) : null}
                      {selectable ? (
                        <td
                          className="w-10 px-3 py-2.5"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <Checkbox
                            checked={checked}
                            aria-label={`Select row ${key}`}
                            onCheckedChange={(next) => {
                              if (!onSelectionChange) return
                              if (next) {
                                onSelectionChange([...selectedKeys, key])
                              } else {
                                onSelectionChange(selectedKeys.filter((k) => k !== key))
                              }
                            }}
                          />
                        </td>
                      ) : null}
                      {columns.map((col, cIdx) => {
                        const raw = col.dataIndex
                          ? (row as Record<string, unknown>)[String(col.dataIndex)]
                          : undefined
                        const content = col.render
                          ? col.render(raw as never, row, rIdx)
                          : raw === null || raw === undefined
                            ? '—'
                            : String(raw)
                        return (
                          <td
                            key={col.key ?? String(col.dataIndex ?? cIdx)}
                            className={cn(
                              'text-app-default px-3 py-2.5 align-middle text-xs sm:text-sm',
                              alignClass(col.align),
                              col.className,
                            )}
                          >
                            {content}
                          </td>
                        )
                      })}
                    </tr>
                    {isExpanded && expandable?.expandedRowRender ? (
                      <tr className="bg-app-recessed/50">
                        <td colSpan={totalCols} className="px-4 py-3">
                          {expandable.expandedRowRender(row, rIdx)}
                        </td>
                      </tr>
                    ) : null}
                  </Fragment>
                )
              })
            )}
          </tbody>
        </table>
      </div>

      {showClientPager ? (
        <div className="border-app-line bg-app-recessed/40 flex items-center justify-between gap-3 border-t px-3 py-2 text-xs">
          <span className="text-app-subtle tabular-nums">
            {safeClientPage} / {totalClientPages} ({dataSource.length})
          </span>
          <div className="flex items-center gap-1.5">
            <Button
              size="xs"
              disabled={safeClientPage <= 1}
              onClick={() => setClientPage((p) => Math.max(1, p - 1))}
              icon={<CaretLeft className="size-3" />}
            >
              {prevLabel}
            </Button>
            <Button
              size="xs"
              disabled={safeClientPage >= totalClientPages}
              onClick={() => setClientPage((p) => Math.min(totalClientPages, p + 1))}
            >
              {nextLabel}
              <CaretRight className="size-3" />
            </Button>
          </div>
        </div>
      ) : null}

      {showServerPager && serverPagination ? (
        <div className="border-app-line bg-app-recessed/40 flex items-center justify-between gap-3 border-t px-3 py-2 text-xs">
          <span className="text-app-subtle tabular-nums">
            {serverPagination.page + 1} /{' '}
            {Math.max(1, Math.ceil(serverPagination.total / serverPagination.pageSize))} (
            {serverPagination.total})
          </span>
          <div className="flex items-center gap-1.5">
            <Button
              size="xs"
              disabled={serverPagination.page <= 0}
              onClick={() => serverPagination.onPageChange(Math.max(0, serverPagination.page - 1))}
              icon={<CaretLeft className="size-3" />}
            >
              {prevLabel}
            </Button>
            <Button
              size="xs"
              disabled={
                (serverPagination.page + 1) * serverPagination.pageSize >= serverPagination.total
              }
              onClick={() => serverPagination.onPageChange(serverPagination.page + 1)}
            >
              {nextLabel}
              <CaretRight className="size-3" />
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  )
}
