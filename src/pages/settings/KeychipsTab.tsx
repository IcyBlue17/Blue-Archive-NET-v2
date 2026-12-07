import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Copy, KeyRound, Plus, Sparkles, Trash2 } from 'lucide-react'
import { ApiError } from '@/api/client'
import { addMyKeychip, deleteMyKeychip, fetchMyKeychips, MY_KEYCHIPS_KEY } from '@/lib/keychips'
import { formatKeychip, shortKeychip } from '@/lib/format'
import { useI18n } from '@/lib/i18n'
import {
  Button,
  ConfirmDialog,
  EmptyState,
  Input,
  SectionHeader,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  toast,
} from '@/components/ui'

export function KeychipsTab() {
  const { bi, t } = useI18n()
  const qc = useQueryClient()

  const [manualId, setManualId] = useState('')
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null)

  const keychipsQuery = useQuery({
    queryKey: MY_KEYCHIPS_KEY,
    queryFn: fetchMyKeychips,
  })

  const allocateMutation = useMutation({
    mutationFn: () => addMyKeychip(),
    onSuccess: (res) => {
      void qc.invalidateQueries({ queryKey: ['settings', 'keychips'] })
      toast.success(`${bi('已生成', 'Generated')}: ${formatKeychip(res.keychipId)}`)
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : bi('分配失败', 'Allocate failed'))
    },
  })

  const addMutation = useMutation({
    mutationFn: () => addMyKeychip(manualId.trim()),
    onSuccess: () => {
      setManualId('')
      void qc.invalidateQueries({ queryKey: ['settings', 'keychips'] })
      toast.success(bi('Keychip 已添加', 'Keychip added'))
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : bi('添加失败', 'Add failed'))
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (keychipId: string) => deleteMyKeychip(keychipId),
    onSuccess: () => {
      setDeleteTarget(null)
      void qc.invalidateQueries({ queryKey: ['settings', 'keychips'] })
      toast.success(bi('Keychip 已删除', 'Keychip deleted'))
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : bi('删除失败', 'Delete failed'))
    },
  })

  const keychips = keychipsQuery.data ?? []

  const handleAdd = (e: FormEvent) => {
    e.preventDefault()
    if (!manualId.trim()) return
    addMutation.mutate()
  }

  return (
    <div className="space-y-4 max-w-2xl">
      <SectionHeader
        title="Keychips"
        meta={keychips.length}
        action={
          <Button
            variant="primary"
            size="xs"
            loading={allocateMutation.isPending}
            onClick={() => allocateMutation.mutate()}
          >
            <Sparkles className="h-3.5 w-3.5" />
            {bi('生成 Keychip', 'Generate')}
          </Button>
        }
      />

      <form onSubmit={handleAdd} className="flex items-center gap-2">
        <Input
          className="font-mono text-xs"
          value={manualId}
          onChange={(e) => setManualId(e.target.value)}
          placeholder="A63E-01A88888888"
        />
        <Button
          type="submit"
          variant="outline"
          size="md"
          disabled={!manualId.trim()}
          loading={addMutation.isPending}
        >
          <Plus className="h-3.5 w-3.5" />
          {t('common.add')}
        </Button>
      </form>

      {keychips.length === 0 ? (
        <EmptyState
          icon={<KeyRound className="h-5 w-5" />}
          title={bi('暂无 Keychip', 'No keychips')}
        />
      ) : (
        <Table>
          <TableHead>
            <TableRow>
              <TableHeader>{bi('Keychip（segatools）', 'Keychip (segatools)')}</TableHeader>
              <TableHeader>{bi('机台上报', 'Cabinet sends')}</TableHeader>
              <TableHeader className="text-right">{t('common.actions')}</TableHeader>
            </TableRow>
          </TableHead>
          <TableBody>
            {keychips.map((kc) => (
              <TableRow key={kc}>
                <TableCell className="font-mono text-xs tabular-nums">{formatKeychip(kc)}</TableCell>
                <TableCell className="font-mono text-xs tabular-nums text-fg-subtle">
                  {shortKeychip(kc)}
                </TableCell>
                <TableCell className="text-right">
                  <div className="inline-flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="xs"
                      onClick={async () => {
                        await navigator.clipboard.writeText(formatKeychip(kc))
                        toast.success(t('common.copied'))
                      }}
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="xs"
                      className="text-danger hover:text-danger"
                      onClick={() => setDeleteTarget(kc)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) deleteMutation.mutate(deleteTarget)
        }}
        title={bi('删除 Keychip', 'Delete Keychip')}
        confirmLabel={t('common.delete')}
        cancelLabel={t('common.cancel')}
        danger
        loading={deleteMutation.isPending}
      >
        <p className="text-xs font-mono text-fg-muted">{formatKeychip(deleteTarget)}</p>
      </ConfirmDialog>
    </div>
  )
}
