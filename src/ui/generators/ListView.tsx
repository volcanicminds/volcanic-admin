/**
 * Generated list view — orchestrates data/state (omni-search, sort, pagination,
 * delete) and swaps the presentation layer between table and card layouts. The
 * available layouts and default come from the manifest; the chosen layout is
 * persisted per resource in localStorage.
 *
 * Search / sort / filters / page live in `useListState`: per resource, restored
 * on return from a record (see listState.ts).
 *
 * With a bulk delete or a bulk action the rows can be selected, and the bottom bar
 * offers what can run on them. The selection is the rows on screen: another
 * page, page size, sort, filter or search clears it.
 */
import { useEffect, useMemo, useState } from 'react'
import { useList, useDelete, useDeleteMany, useNavigation } from '@refinedev/core'
import type { CrudSorting } from '@refinedev/core'
import { Plus, Search, LayoutGrid, Table as TableIcon, ArrowUp, ArrowDown, ArrowUpDown, X, Trash2 } from 'lucide-react'
import { Button } from '@/ui/components/ui/button'
import { Input } from '@/ui/components/ui/input'
import { ConfirmDialog } from '@/ui/components/ConfirmDialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/ui/components/ui/select'
import { cn } from '@/lib/utils'
import { useT, searchFilter } from '@/engine'
import type { ResourceModel, ListLayout } from '@/engine'
import { ListTable } from './ListTable'
import { ListCards } from './ListCards'
import { ListIO } from './ListIO'
import { FilterBar, toCrudFilters } from './FilterBar'
import { PresetChips, PresetEditor } from './FilterPresets'
import { useFilterPresets } from './presets'
import { useListState } from './listState'
import { PAGE_BAR } from './layout'
import { BulkActions, CollectionActions, bulkActionsOf } from '../actions/ActionButtons'

const layoutKey = (name: string) => `volcanic.admin.list.${name}.layout`
const pageSizeKey = (name: string) => `volcanic.admin.list.${name}.pageSize`
const PAGE_SIZES = [10, 20, 50, 100]

export function ListView({ model }: { model: ResourceModel }) {
  const t = useT()
  const { spec } = model
  const { create, edit, show } = useNavigation()
  const { mutate: deleteOne } = useDelete()
  const { mutate: deleteMany } = useDeleteMany()

  const layouts: ListLayout[] = model.list.layouts
  const [layout, setLayout] = useState<ListLayout>(() => {
    const stored = localStorage.getItem(layoutKey(spec.name))
    if (stored === 'table' || stored === 'card') return stored
    return model.list.defaultLayout
  })
  const chooseLayout = (l: ListLayout) => {
    setLayout(l)
    localStorage.setItem(layoutKey(spec.name), l)
  }

  const [pageSize, setPageSize] = useState<number>(() => {
    const stored = Number(localStorage.getItem(pageSizeKey(spec.name)))
    return PAGE_SIZES.includes(stored) ? stored : 20
  })

  const list = useListState(model)
  const { page, search: appliedSearch, sorters, filters: filterDraft } = list.state
  const { setPage, setSorters, setFilters: setFilterDraft } = list

  const presets = useFilterPresets(model)

  const choosePageSize = (n: number) => {
    setPageSize(n)
    setPage(1)
    localStorage.setItem(pageSizeKey(spec.name), String(n))
  }

  // Search input draft — only committed to the query (and persisted) on submit.
  const [search, setSearch] = useState(appliedSearch)
  useEffect(() => setSearch(appliedSearch), [appliedSearch])
  const [toDelete, setToDelete] = useState<string | null>(null)

  const fieldFilters = useMemo(() => toCrudFilters(model, filterDraft), [model, filterDraft])

  // The omni-search expands here, where the manifest's searchable fields are in hand: the v5
  // Magic Query has no `q` parameter and answers 400 for a field it does not know, so the OR
  // has to be written out rather than handed to the backend as a word.
  const filters = useMemo(
    () => [...searchFilter(appliedSearch, spec.search?.fields ?? [], spec.search?.operator), ...fieldFilters],
    [appliedSearch, spec.search?.fields, spec.search?.operator, fieldFilters]
  )

  const { data, isLoading } = useList({
    resource: spec.name,
    pagination: { current: page, pageSize, mode: 'server' },
    sorters,
    filters
  })

  const records = data?.data ?? []
  const total = data?.total ?? 0
  const pageCount = Math.max(1, Math.ceil(total / pageSize))

  // A restored page can outrun a shrunken result set (records deleted, or a
  // narrower filter): fall back to the last page that exists.
  useEffect(() => {
    if (!isLoading && page > pageCount) setPage(pageCount)
  }, [isLoading, page, pageCount, setPage])

  const toggleSort = (field: string) => {
    const cur = sorters.find((s) => s.field === field)
    if (!cur) return setSorters([{ field, order: 'asc' }])
    if (cur.order === 'asc') return setSorters([{ field, order: 'desc' }])
    setSorters([])
  }

  // "Sort by" control: a select of orderable fields + a direction toggle.
  const titleField = Array.isArray(spec.titleField) ? spec.titleField[0] : (spec.titleField ?? 'name')
  const sortFields = model.sortFields
  // Translate a chosen field into Magic Query sorters (a relation sorts by its
  // title and tie-breaks by the row title).
  const buildSorters = (name: string, order: 'asc' | 'desc'): CrudSorting => {
    const f = model.field(name)
    if (f?.type === 'relation' && f.relation?.titleField) {
      const rel = `${name}.${f.relation.titleField}`
      return rel === titleField ? [{ field: rel, order }] : [{ field: rel, order }, { field: titleField, order }]
    }
    return [{ field: name, order }]
  }
  // Match the current primary sorter back to a sort-field option.
  const activeSortBase = sorters[0]?.field.split('.')[0]
  const activeSortField = sortFields.find((f) => f.name === activeSortBase)?.name ?? ''
  const activeSortOrder: 'asc' | 'desc' = sorters[0]?.order === 'desc' ? 'desc' : 'asc'
  const applySort = (name: string, order: 'asc' | 'desc') => {
    setSorters(name ? buildSorters(name, order) : [])
  }

  const canCreate = model.hasAction('create')
  const canEdit = model.hasAction('update')
  const canDelete = model.canDeleteAt('row')
  const canBulkDelete = model.canDeleteAt('bulk')
  const selectable = canBulkDelete || bulkActionsOf(model).length > 0

  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set())
  const [bulkDeleting, setBulkDeleting] = useState(false)
  const clearSelection = () => setSelected(new Set())
  useEffect(() => setSelected(new Set()), [page, pageSize, sorters, filters])
  // Only the rows still listed: a row deleted or filtered out since it was ticked drops out.
  const selectedRecords = records.filter((r) => selected.has(String(r.id)))
  const selection = selectable
    ? {
        selected,
        toggle: (id: string) =>
          setSelected((prev) => {
            const next = new Set(prev)
            if (!next.delete(id)) next.add(id)
            return next
          }),
        toggleAll: () =>
          setSelected(
            records.length && selectedRecords.length === records.length
              ? new Set()
              : new Set(records.map((r) => String(r.id)))
          )
      }
    : undefined

  const presentation = {
    model,
    records,
    isLoading,
    t,
    canEdit,
    canDelete,
    canShow: model.hasShow,
    onShow: (id: string) => show(spec.name, id),
    onEdit: (id: string) => edit(spec.name, id),
    onOpen: model.detail && ((id: string) => (model.detail === 'edit' ? edit : show)(spec.name, id)),
    onDelete: (id: string) => setToDelete(id),
    selection
  }

  return (
    <div className="space-y-4">
      {/* Title + actions + search/filter/sort, pinned while the list scrolls. */}
      <div className={`${PAGE_BAR.top} space-y-3`}>
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">{t(spec.label.plural)}</h1>
        <div className="flex flex-wrap items-center justify-end gap-2">
          <ListIO model={model} filters={filters} sorters={sorters} canWrite={canCreate || canEdit} />
          <CollectionActions model={model} t={t} filters={filters} />
          {layouts.length > 1 && (
            <div className="flex h-9 items-center rounded-md border p-0.5">
              <Button
                size="icon"
                variant="ghost"
                className={cn('h-7 w-7', layout === 'table' && 'bg-accent text-foreground')}
                title={t('list.layout.table')}
                aria-label={t('list.layout.table')}
                onClick={() => chooseLayout('table')}
              >
                <TableIcon />
              </Button>
              <Button
                size="icon"
                variant="ghost"
                className={cn('h-7 w-7', layout === 'card' && 'bg-accent text-foreground')}
                title={t('list.layout.card')}
                aria-label={t('list.layout.card')}
                onClick={() => chooseLayout('card')}
              >
                <LayoutGrid />
              </Button>
            </div>
          )}
          {canCreate && (
            <Button onClick={() => create(spec.name)}>
              <Plus /> {t('action.new')}
            </Button>
          )}
        </div>
      </div>

      {(spec.search || sortFields.length > 0 || model.filterFields.length > 0) && (
        <div className="flex flex-wrap items-center gap-3">
          {spec.search && (
            <form
              className="flex w-full max-w-sm items-center gap-2"
              onSubmit={(e) => {
                e.preventDefault()
                list.setSearch(search)
              }}
            >
              <Input
                aria-label={t('action.search')}
                placeholder={t('action.search')}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <Button type="submit" variant="secondary" size="icon" aria-label={t('action.search')}>
                <Search />
              </Button>
            </form>
          )}
          <FilterBar model={model} draft={filterDraft} setDraft={setFilterDraft} t={t}>
            <PresetEditor model={model} draft={filterDraft} api={presets} t={t} />
          </FilterBar>
          <PresetChips model={model} draft={filterDraft} setDraft={setFilterDraft} api={presets} t={t} />
          {sortFields.length > 0 && (
            <div className="flex items-center gap-1">
              <Select
                // Radix Select won't fall back to the placeholder when a controlled
                // value flips to undefined (controlled→uncontrolled keeps the last
                // label). Remounting on clear resets it to "Sort by" cleanly.
                key={activeSortField || 'unset'}
                value={activeSortField || undefined}
                onValueChange={(v) => applySort(v, activeSortOrder)}
              >
                <SelectTrigger className="h-9 w-[11rem]">
                  <SelectValue placeholder={t('sort.by')} />
                </SelectTrigger>
                <SelectContent>
                  {sortFields.map((f) => (
                    <SelectItem key={f.name} value={f.name}>
                      {t(f.label ?? `field.${spec.name}.${f.name}`)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                variant="outline"
                size="icon"
                disabled={!activeSortField}
                title={activeSortOrder === 'asc' ? t('sort.asc') : t('sort.desc')}
                onClick={() => applySort(activeSortField, activeSortOrder === 'asc' ? 'desc' : 'asc')}
              >
                {!activeSortField ? <ArrowUpDown /> : activeSortOrder === 'asc' ? <ArrowUp /> : <ArrowDown />}
              </Button>
              {activeSortField && (
                <Button
                  variant="ghost"
                  size="icon"
                  title={t('sort.clear')}
                  onClick={() => applySort('', 'asc')}
                >
                  <X />
                </Button>
              )}
            </div>
          )}
        </div>
      )}
      </div>

      {layout === 'card' ? (
        <ListCards {...presentation} />
      ) : (
        <ListTable {...presentation} sorters={sorters} onToggleSort={toggleSort} />
      )}

      {/* Pagination bar, mirroring the toolbar above. `sticky bottom` is asymmetric
          (it only ever shifts a box UP), so it gives both regimes for free: with a
          short list nothing overflows and the bar stays in flow right under the
          results; with a long one it rides the bottom edge instead of sitting
          off-screen, and un-sticks by itself once you reach the end, so no row is
          permanently covered.
          With a selection its left side turns into the bulk bar, at the same height:
          a bar appearing above the list would push the rows away from the pointer. */}
      <div className={`${PAGE_BAR.bottom} flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-sm text-muted-foreground`}>
        {selectedRecords.length > 0 ? (
          <div className="flex flex-wrap items-center gap-2 text-foreground">
            <span className="font-medium">{t('list.selected', { count: selectedRecords.length })}</span>
            <BulkActions model={model} records={selectedRecords} t={t} onDone={clearSelection} />
            {canBulkDelete && (
              <Button variant="outline" size="sm" onClick={() => setBulkDeleting(true)}>
                <Trash2 className="text-destructive" /> {t('action.delete')} ({selectedRecords.length})
              </Button>
            )}
            <Button variant="ghost" size="sm" onClick={clearSelection}>
              <X /> {t('list.clearSelection')}
            </Button>
          </div>
        ) : (
          <div className="flex items-center gap-3">
            <span>
              {t('list.pageInfo', { page, pageCount })} · {total}
            </span>
            <div className="flex items-center gap-2">
              <span>{t('list.pageSize')}</span>
              <Select value={String(pageSize)} onValueChange={(v) => choosePageSize(Number(v))}>
                <SelectTrigger className="h-8 w-[4.5rem]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PAGE_SIZES.map((n) => (
                    <SelectItem key={n} value={String(n)}>
                      {n}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        )}
        <div className="flex gap-2">
          <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>
            {t('list.prev')}
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={page >= pageCount}
            onClick={() => setPage(page + 1)}
          >
            {t('list.next')}
          </Button>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(toDelete)}
        onOpenChange={(o) => !o && setToDelete(null)}
        title={t('action.delete.confirmTitle')}
        description={t('action.delete.confirmText')}
        confirmLabel={t('action.delete')}
        cancelLabel={t('action.cancel')}
        destructive
        onConfirm={() => {
          if (toDelete) deleteOne({ resource: spec.name, id: toDelete })
          setToDelete(null)
        }}
      />

      <ConfirmDialog
        open={bulkDeleting}
        onOpenChange={setBulkDeleting}
        title={t('action.deleteMany.confirmTitle', { count: selectedRecords.length })}
        description={t('action.delete.confirmText')}
        confirmLabel={t('action.delete')}
        cancelLabel={t('action.cancel')}
        destructive
        onConfirm={() => {
          const ids = selectedRecords.map((r) => String(r.id))
          if (ids.length) deleteMany({ resource: spec.name, ids }, { onSuccess: clearSelection })
          setBulkDeleting(false)
        }}
      />
    </div>
  )
}
