import { useMemo, useState, type ReactNode } from 'react'
import { Portal } from '@ark-ui/react/portal'
import { Select as ArkSelect, createListCollection } from '@ark-ui/react/select'
import { CaretDown, Check, MagnifyingGlass, X } from '@phosphor-icons/react'
import { cn } from '@/components/ui/cn'

export type SelectOption<T extends string | number = string> = {
  label: ReactNode
  value: T
  disabled?: boolean
  searchText?: string
}

export type SelectProps<T extends string | number = string> = {
  options: SelectOption<T>[]
  value?: T | null
  defaultValue?: T
  onChange?: (value: T) => void
  onClear?: () => void
  allowClear?: boolean
  searchable?: boolean
  placeholder?: string
  searchPlaceholder?: string
  disabled?: boolean
  size?: 'sm' | 'md'
  className?: string
  'aria-label'?: string
}

type InternalItem<T extends string | number> = {
  raw: T
  value: string
  label: ReactNode
  disabled?: boolean
  search: string
}

export function Select<T extends string | number = string>({
  options,
  value,
  defaultValue,
  onChange,
  onClear,
  allowClear = false,
  searchable,
  placeholder = 'Select...',
  searchPlaceholder = 'Filter...',
  disabled = false,
  size = 'md',
  className,
  'aria-label': ariaLabel,
}: SelectProps<T>) {
  const [query, setQuery] = useState('')
  const showSearch = searchable ?? options.length > 12

  const items = useMemo<InternalItem<T>[]>(
    () =>
      options.map((o) => ({
        raw: o.value,
        value: String(o.value),
        label: o.label,
        disabled: o.disabled,
        search: (o.searchText ?? (typeof o.label === 'string' ? o.label : String(o.value))).toLowerCase(),
      })),
    [options],
  )

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return items
    return items.filter((item) => item.search.includes(q) || item.value.toLowerCase().includes(q))
  }, [items, query])

  const collection = useMemo(
    () =>
      createListCollection({
        items: filteredItems,
        itemToString: (item) => (typeof item.label === 'string' ? item.label : item.value),
        itemToValue: (item) => item.value,
        isItemDisabled: (item) => Boolean(item.disabled),
      }),
    [filteredItems],
  )

  const selectedOption = useMemo(
    () => items.find((i) => i.value === (value !== undefined && value !== null ? String(value) : '')),
    [items, value],
  )

  const valueArray = value !== undefined && value !== null && String(value) !== '' ? [String(value)] : []
  const defaultArray = defaultValue !== undefined ? [String(defaultValue)] : undefined

  return (
    <ArkSelect.Root
      collection={collection}
      value={value !== undefined ? valueArray : undefined}
      defaultValue={defaultArray}
      disabled={disabled}
      onOpenChange={(details) => {
        if (!details.open) setQuery('')
      }}
      onValueChange={(details) => {
        const nextVal = details.value[0]
        if (nextVal === undefined) {
          onClear?.()
          return
        }
        const hit = items.find((i) => i.value === nextVal)
        if (hit && onChange) {
          onChange(hit.raw)
        }
      }}
      positioning={{ sameWidth: true, gutter: 6 }}
      className={cn('relative w-full', className)}
    >
      <ArkSelect.Control className="relative flex w-full items-center">
        <ArkSelect.Trigger
          aria-label={ariaLabel}
          className={cn(
            'bg-app-base border-app-border text-app-default flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg border text-left transition-colors duration-150 outline-none',
            'hover:border-app-muted focus-visible:border-app-brand focus-visible:ring-app-brand/25 focus-visible:ring-2',
            'disabled:bg-app-recessed disabled:cursor-not-allowed disabled:opacity-60',
            size === 'sm' ? 'h-8 px-2.5 text-xs' : 'h-9 px-3 text-sm',
          )}
        >
          <span className={cn('min-w-0 flex-1 truncate', !selectedOption && 'text-app-muted')}>
            {selectedOption ? selectedOption.label : placeholder}
          </span>
          <span className="flex shrink-0 items-center gap-1">
            {allowClear && selectedOption ? (
              <span
                role="button"
                tabIndex={-1}
                aria-label="Clear"
                onClick={(e) => {
                  e.stopPropagation()
                  onClear?.()
                }}
                className="text-app-muted hover:text-app-default rounded p-0.5 transition-colors"
              >
                <X className="size-3.5" weight="bold" />
              </span>
            ) : null}
            <ArkSelect.Indicator className="text-app-muted transition-transform duration-150 data-[state=open]:rotate-180">
              <CaretDown className="size-3.5" weight="bold" />
            </ArkSelect.Indicator>
          </span>
        </ArkSelect.Trigger>
      </ArkSelect.Control>

      <Portal>
        <ArkSelect.Positioner className="z-50">
          <ArkSelect.Content
            className="banet-popover-panel border-app-line bg-app-elevated text-app-default max-h-72 overflow-hidden rounded-xl border p-1 shadow-lg outline-none"
            style={{ boxShadow: 'var(--app-shadow-md)' }}
          >
            {showSearch ? (
              <div className="border-app-line mb-1 flex items-center gap-1.5 border-b px-2 py-1.5">
                <MagnifyingGlass className="text-app-muted size-3.5 shrink-0" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => e.stopPropagation()}
                  placeholder={searchPlaceholder}
                  className="text-app-default placeholder:text-app-muted w-full bg-transparent text-xs outline-none"
                />
              </div>
            ) : null}
            <div className="max-h-56 overflow-y-auto">
              {filteredItems.length === 0 ? (
                <div className="text-app-muted px-3 py-4 text-center text-xs">—</div>
              ) : (
                filteredItems.map((item) => (
                  <ArkSelect.Item
                    key={item.value}
                    item={item}
                    className="text-app-default data-[highlighted]:bg-app-fill data-[state=checked]:text-app-brand flex cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-sm transition-colors outline-none data-[disabled]:cursor-not-allowed data-[disabled]:opacity-40"
                  >
                    <ArkSelect.ItemText className="min-w-0 flex-1 truncate">{item.label}</ArkSelect.ItemText>
                    <ArkSelect.ItemIndicator className="text-app-brand shrink-0">
                      <Check className="size-3.5" weight="bold" />
                    </ArkSelect.ItemIndicator>
                  </ArkSelect.Item>
                ))
              )}
            </div>
          </ArkSelect.Content>
        </ArkSelect.Positioner>
      </Portal>
      <ArkSelect.HiddenSelect />
    </ArkSelect.Root>
  )
}
