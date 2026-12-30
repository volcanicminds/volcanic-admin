/** What a dashboard widget asks of its list. Pure: the view only draws it. */
import type { DashboardWidget, ResolvedField, ResourceModel } from '@/engine'
import { kindOf, type FilterDraft } from '@/ui/generators/FilterBar'

export interface Bucket {
  key: string
  /** An i18n key, or, for a month, its name in the reader's language. */
  label: string
  written?: true
  filters: FilterDraft
}

/** The filters of a widget as the dialog holds them, where a boolean is the text of its choice. */
export function widgetDraft(filters: Record<string, unknown>): FilterDraft {
  return Object.fromEntries(Object.entries(filters).map(([k, v]) => [k, typeof v === 'boolean' ? String(v) : v]))
}

const day = (d: Date) =>
  [String(d.getFullYear()), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-')

/** The last months, oldest first, each from its first to its last moment in the browser's zone. */
function monthBuckets(field: ResolvedField, months: number, locale: string, now: Date): Bucket[] {
  const name = new Intl.DateTimeFormat(locale, { month: 'short', year: 'numeric' })
  return Array.from({ length: months }, (_, i) => {
    const from = new Date(now.getFullYear(), now.getMonth() - (months - 1 - i), 1)
    const next = new Date(from.getFullYear(), from.getMonth() + 1, 1)
    const range =
      field.type === 'date'
        ? { min: day(from), max: day(new Date(next.getFullYear(), next.getMonth(), 0)) }
        : { min: from.toISOString(), max: new Date(next.getTime() - 1).toISOString() }
    return { key: day(from), label: name.format(from), written: true, filters: { [field.name]: range } }
  })
}

/** The bars of a chart, each with the filters that count it. */
export function bucketsOf(widget: DashboardWidget, locale: string, now = new Date()): Bucket[] {
  const { by } = widget
  if (!by) return []
  const base = widgetDraft(widget.filters)
  const bars: Bucket[] =
    by.type === 'enum'
      ? (by.options ?? []).map((o) => ({ key: o.value, label: o.label, filters: { [by.name]: [o.value] } }))
      : by.type === 'boolean'
        ? ['true', 'false'].map((v) => ({
            key: v,
            label: v === 'true' ? 'filter.yes' : 'filter.no',
            filters: { [by.name]: v }
          }))
        : monthBuckets(by, widget.months, locale, now)
  return bars.map((b) => ({ ...b, filters: { ...base, ...b.filters } }))
}

/**
 * Whether the list can open on exactly these records: its dialog must offer every field, or the
 * filter in force could be neither seen nor taken off.
 */
export function canOpenList(model: ResourceModel, filters: FilterDraft): boolean {
  return Object.keys(filters).every((name) => model.filterFields.some((f) => f.name === name && kindOf(f)))
}
