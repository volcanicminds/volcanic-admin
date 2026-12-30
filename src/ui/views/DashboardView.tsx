/**
 * The landing page a project declares in its overrides (`dashboard`): counts of its lists, whole
 * or split by the values of a field. Each number is the total the backend sends with a page of one
 * record, so no route of its own is needed, and it opens the list it counts.
 */
import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { useList, usePermissions } from '@refinedev/core'
import { Link } from 'react-router'
import { canReachResource, useI18n, useT } from '@/engine'
import type { DashboardModel, DashboardWidget, ResourceModel } from '@/engine'
import { cn } from '@/lib/utils'
import { Card } from '@/ui/components/ui/card'
import { useAdminConfig } from '@/ui/config'
import { toCrudFilters, type FilterDraft } from '@/ui/generators/FilterBar'
import { presetListState } from '@/ui/generators/listState'
import { bucketsOf, canOpenList, widgetDraft, type Bucket } from './dashboard'

const COLUMNS: Record<number, string> = {
  1: '',
  2: 'sm:grid-cols-2',
  3: 'sm:grid-cols-2 xl:grid-cols-3',
  4: 'sm:grid-cols-2 xl:grid-cols-4'
}
const SPAN: Record<number, string> = {
  1: '',
  2: 'sm:col-span-2',
  3: 'sm:col-span-2 xl:col-span-3',
  4: 'sm:col-span-2 xl:col-span-4'
}

function useTotal(model: ResourceModel, filters: FilterDraft) {
  const { data, error } = useList({
    resource: model.spec.name,
    filters: toCrudFilters(model, filters),
    pagination: { current: 1, pageSize: 1, mode: 'server' },
    // The card says it in place: one failure must not raise a toast per number.
    errorNotification: false
  })
  return { total: data?.total, error }
}

/** Opens the list on the records behind a number, or shows plain text where it could not show them all. */
function ListLink({ model, filters, className, children }: { model: ResourceModel; filters: FilterDraft; className?: string; children: ReactNode }) {
  if (!canOpenList(model, filters)) return <span className={className}>{children}</span>
  return (
    <Link to={`/${model.spec.path}`} onClick={() => presetListState(model, filters)} className={cn('hover:underline', className)}>
      {children}
    </Link>
  )
}

function Total({ total, error, className }: { total?: number; error: { message?: string } | null; className?: string }) {
  const { t, locale } = useI18n()
  if (error) return <span className="text-sm text-destructive">{error.message || t('error.generic')}</span>
  if (total === undefined) {
    return (
      <span className={cn('inline-block w-8 rounded bg-muted text-transparent motion-safe:animate-pulse', className)}>
        <span className="sr-only">{t('state.loading')}</span>
        <span aria-hidden>0</span>
      </span>
    )
  }
  return <span className={cn('tabular-nums', className)}>{new Intl.NumberFormat(locale).format(total)}</span>
}

function StatCard({ widget }: { widget: DashboardWidget }) {
  const { t } = useI18n()
  const filters = widgetDraft(widget.filters)
  const { total, error } = useTotal(widget.model, filters)
  return (
    <Card className={cn('space-y-2 p-5', SPAN[widget.colSpan])}>
      <h2 className="text-sm font-medium text-muted-foreground">
        <ListLink model={widget.model} filters={filters}>
          {t(widget.label ?? widget.model.spec.label.plural)}
        </ListLink>
      </h2>
      <p>
        <Total total={total} error={error} className="text-3xl font-semibold" />
      </p>
    </Card>
  )
}

function Bar({ model, bucket, max, onTotal }: { model: ResourceModel; bucket: Bucket; max: number; onTotal: (key: string, total: number) => void }) {
  const t = useT()
  const { total, error } = useTotal(model, bucket.filters)
  useEffect(() => {
    if (total !== undefined) onTotal(bucket.key, total)
  }, [bucket.key, total, onTotal])
  return (
    <li className="space-y-1">
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <ListLink model={model} filters={bucket.filters} className="min-w-0 truncate">
          {bucket.written ? bucket.label : t(bucket.label)}
        </ListLink>
        <Total total={total} error={error} className="font-medium" />
      </div>
      <div aria-hidden className="h-2 overflow-hidden rounded-full bg-muted">
        <div
          className="h-full rounded-full bg-primary motion-safe:transition-[width]"
          style={{ width: `${max > 0 ? ((total ?? 0) / max) * 100 : 0}%` }}
        />
      </div>
    </li>
  )
}

function ChartCard({ widget }: { widget: DashboardWidget }) {
  const { t, locale } = useI18n()
  const [totals, setTotals] = useState<Record<string, number>>({})
  const onTotal = useCallback((key: string, total: number) => setTotals((prev) => ({ ...prev, [key]: total })), [])
  const { model, by } = widget
  const field = t(by?.label ?? `field.${model.spec.name}.${by?.name}`)
  const buckets = bucketsOf(widget, locale)
  const max = Math.max(0, ...buckets.map((b) => totals[b.key] ?? 0))
  return (
    <Card className={cn('space-y-4 p-5', SPAN[widget.colSpan])}>
      <h2 className="text-sm font-medium text-muted-foreground">
        {widget.label ? t(widget.label) : `${t(model.spec.label.plural)} · ${field}`}
      </h2>
      <ul className="space-y-3">
        {buckets.map((bucket) => (
          <Bar key={bucket.key} model={model} bucket={bucket} max={max} onTotal={onTotal} />
        ))}
      </ul>
    </Card>
  )
}

export function DashboardView({ dashboard }: { dashboard: DashboardModel }) {
  const { t } = useI18n()
  const { branding } = useAdminConfig()
  const appName = branding?.appName ?? 'Volcanic Admin'
  const title = t(dashboard.label)
  useEffect(() => {
    document.title = `${title} · ${appName}`
  }, [title, appName])

  // Unlike the menu, nothing is drawn until the roles are known: a widget is a request, and one
  // to a list this user may not read comes back refused.
  const { data: roles } = usePermissions<string[]>()
  const widgets = roles ? dashboard.widgets.filter((w) => canReachResource(w.model, roles)) : []

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">{title}</h1>
      {roles && widgets.length === 0 && <p className="text-sm text-muted-foreground">{t('dashboard.empty')}</p>}
      <div className={cn('grid grid-cols-1 items-start gap-4', COLUMNS[dashboard.columns])}>
        {widgets.map((widget, i) =>
          widget.kind === 'stat' ? <StatCard key={i} widget={widget} /> : <ChartCard key={i} widget={widget} />
        )}
      </div>
    </div>
  )
}
