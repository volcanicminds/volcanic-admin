/**
 * What the screen of one record shows beside its fields: the title, the strip of system fields and
 * the actions on the record. The show view draws them, and so does the edit form of a resource
 * whose records open in edit (`detail: 'edit'`), where it is the only screen that can.
 */
import { useState, type ReactNode } from 'react'
import { useDelete, useNavigation } from '@refinedev/core'
import { useNavigate } from 'react-router'
import { CopyPlus, Trash2 } from 'lucide-react'
import { Button } from '@/ui/components/ui/button'
import { ConfirmDialog } from '@/ui/components/ConfirmDialog'
import { useT } from '@/engine'
import type { ResourceModel } from '@/engine'
import { CopyButton } from '@/ui/widgets/display'
import { RowActions } from '@/ui/actions/ActionButtons'
import { buildCloneSeed, CLONE_STATE_KEY } from './cloneSeed'
import { resolveFields } from './documentTitle'

type DetailRecord = Record<string, any>

/**
 * Relation-aware: a relation in titleField resolves to its titleField (e.g. brand → "BMW"), never
 * "[object Object]" or the raw foreign key. Empty when the record has nothing to be called by.
 */
export function recordTitle(model: ResourceModel, record: DetailRecord | undefined): string {
  return (record && resolveFields(model, record, model.spec.titleField ?? 'name')) || ''
}

/** Compact meta strip for the read-only system fields (id + timestamps). The id
 * carries a copy-to-clipboard button; created/updated are shown when present;
 * `extra` closes the strip on its right. */
export function RecordMeta({ record, extra }: { record: DetailRecord; extra?: ReactNode }) {
  const t = useT()
  const id = record.id
  const created = record.createdAt
  const updated = record.updatedAt
  if (id == null && created == null && updated == null && !extra) return null

  const fmt = (v: unknown) => {
    const d = new Date(v as string)
    return isNaN(d.getTime()) ? String(v) : d.toLocaleString()
  }
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-1 rounded-md border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
      {id != null && (
        <div className="flex items-center gap-1.5">
          <span className="font-medium">{t('meta.id')}</span>
          <code className="font-mono text-[11px]">{String(id)}</code>
          <CopyButton value={String(id)} t={t} />
        </div>
      )}
      {created != null && (
        <div>
          <span className="font-medium">{t('meta.createdAt')}</span> {fmt(created)}
        </div>
      )}
      {updated != null && (
        <div>
          <span className="font-medium">{t('meta.updatedAt')}</span> {fmt(updated)}
        </div>
      )}
      {extra && <div className="ml-auto">{extra}</div>}
    </div>
  )
}

/**
 * The custom actions of the record, then clone, then delete. `children` go between the last two:
 * the main button of the screen stays beside the delete.
 */
export function DetailActions({
  model,
  record,
  id,
  children
}: {
  model: ResourceModel
  record: DetailRecord | undefined
  id: string | undefined
  children?: ReactNode
}) {
  const t = useT()
  const navigate = useNavigate()
  const { spec } = model
  const { list } = useNavigation()
  const { mutate: deleteOne } = useDelete()
  const [confirmDelete, setConfirmDelete] = useState(false)

  const canClone = model.hasAction('create') && spec.clonable !== false

  // Clone: open the create form pre-seeded with this record's writable values
  // (carried in router state). The user reviews and saves, so unique fields like
  // the name are corrected before insert rather than failing on a blind copy.
  const clone = () => {
    if (!record) return
    // Absolute path (leading slash) so it resolves from the router root, not the
    // current /show/:id location; react-router applies any basename.
    const base = `/${spec.path.replace(/^\/+/, '')}`
    navigate(`${base}/create`, { state: { [CLONE_STATE_KEY]: buildCloneSeed(model, record) } })
  }

  return (
    <>
      {record && <RowActions model={model} record={record} t={t} compact={false} inline={3} />}
      {canClone && (
        <Button type="button" variant="outline" onClick={clone}>
          <CopyPlus /> {t('action.clone')}
        </Button>
      )}
      {children}
      {model.canDeleteAt('row') && (
        <Button type="button" variant="destructive" onClick={() => setConfirmDelete(true)}>
          <Trash2 /> {t('action.delete')}
        </Button>
      )}
      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title={t('action.delete.confirmTitle')}
        description={t('action.delete.confirmText')}
        confirmLabel={t('action.delete')}
        cancelLabel={t('action.cancel')}
        destructive
        onConfirm={() => {
          if (id) deleteOne({ resource: spec.name, id }, { onSuccess: () => list(spec.name) })
          setConfirmDelete(false)
        }}
      />
    </>
  )
}
