/**
 * Read-only renderers for list cells and show fields. Mirrors the widget set:
 * enums → colored badge, booleans → check/dash, relations → titleField, dates →
 * locale string, images → thumbnail.
 */
import { useState } from 'react'
import { useApiUrl } from '@refinedev/core'
import { Check, Copy, X, Minus, Star } from 'lucide-react'
import { Badge } from '@/ui/components/ui/badge'
import { absoluteUrl, cn } from '@/lib/utils'
import { ImagePreviewDialog } from '@/ui/components/ImagePreviewDialog'
import type { ResolvedField } from '@/engine'
import { DownloadLink, FileIcon, FileList, fileItems, nameOf, Picture } from './files'
import type { WidgetProps } from './types'

function getValue(record: Record<string, any>, field: ResolvedField): any {
  if (field.type === 'relation' && field.relation) {
    const expanded = record[field.relation.resource] ?? record[field.name]
    if (expanded && typeof expanded === 'object') {
      return expanded[field.relation.titleField ?? 'name'] ?? expanded.id
    }
    return field.relation.foreignKey ? record[field.relation.foreignKey] : record[field.name]
  }
  return record[field.name]
}

/**
 * Whether a field has nothing to show: no value, an empty string, list or map, an image
 * or file field without any. A false boolean and a zero are values.
 */
export function isEmptyValue(record: Record<string, any>, field: ResolvedField): boolean {
  if (field.type === 'image') return imageItems(record, field).length === 0
  if (field.type === 'file') return fileItems(record[field.name]).length === 0
  const v = getValue(record, field)
  if (v == null || v === '') return true
  if (Array.isArray(v)) return v.length === 0
  if (typeof v === 'object' && !(v instanceof Date)) return Object.keys(v).length === 0
  return false
}

// Soft colored badge per enum option (EnumOption.color). Named palette → literal
// Tailwind classes (so they survive the build); any other value falls back to the
// neutral badge + a color dot. Each entry carries its dark variant: the light
// ramp (100 fill / 700 text) is a bright patch on the dark background, so dark
// mode flips to a deep fill with a light text ramp.
const ENUM_BADGE: Record<string, string> = {
  slate: 'border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300',
  gray: 'border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300',
  red: 'border-red-200 bg-red-100 text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300',
  orange:
    'border-orange-200 bg-orange-100 text-orange-700 dark:border-orange-900 dark:bg-orange-950 dark:text-orange-300',
  amber: 'border-amber-200 bg-amber-100 text-amber-800 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-300',
  yellow:
    'border-yellow-200 bg-yellow-100 text-yellow-800 dark:border-yellow-900 dark:bg-yellow-950 dark:text-yellow-300',
  green: 'border-green-200 bg-green-100 text-green-700 dark:border-green-900 dark:bg-green-950 dark:text-green-300',
  emerald:
    'border-emerald-200 bg-emerald-100 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-300',
  teal: 'border-teal-200 bg-teal-100 text-teal-700 dark:border-teal-900 dark:bg-teal-950 dark:text-teal-300',
  blue: 'border-blue-200 bg-blue-100 text-blue-700 dark:border-blue-900 dark:bg-blue-950 dark:text-blue-300',
  indigo:
    'border-indigo-200 bg-indigo-100 text-indigo-700 dark:border-indigo-900 dark:bg-indigo-950 dark:text-indigo-300',
  violet:
    'border-violet-200 bg-violet-100 text-violet-700 dark:border-violet-900 dark:bg-violet-950 dark:text-violet-300',
  purple:
    'border-purple-200 bg-purple-100 text-purple-700 dark:border-purple-900 dark:bg-purple-950 dark:text-purple-300',
  pink: 'border-pink-200 bg-pink-100 text-pink-700 dark:border-pink-900 dark:bg-pink-950 dark:text-pink-300',
  rose: 'border-rose-200 bg-rose-100 text-rose-700 dark:border-rose-900 dark:bg-rose-950 dark:text-rose-300'
}

/** One enum value as a chip: named palette → colored chip, custom color → neutral
 *  chip + dot, unknown option → the raw value. */
function EnumBadge({
  value,
  field,
  t
}: {
  value: unknown
  field: ResolvedField
  t: WidgetProps['t']
}) {
  const opt = field.options?.find((o) => o.value === value)
  const palette = opt?.color ? ENUM_BADGE[opt.color] : undefined
  if (palette) {
    return (
      <Badge variant="outline" className={cn('whitespace-nowrap font-medium', palette)}>
        {opt ? t(opt.label) : String(value)}
      </Badge>
    )
  }
  return (
    <Badge variant="secondary" className="gap-1.5 whitespace-nowrap">
      {opt?.color && (
        <span className="inline-block h-2 w-2 rounded-full" style={{ backgroundColor: opt.color }} />
      )}
      {opt ? t(opt.label) : String(value)}
    </Badge>
  )
}

export interface CellProps {
  record: Record<string, any>
  field: ResolvedField
  t: WidgetProps['t']
}

export function FieldCell({ record, field, t }: CellProps) {
  const apiUrl = useApiUrl()
  const value = getValue(record, field)

  // Boolean is tri-state: true → green check, false → grey cross, undefined → grey dash. False is
  // a state, not a fault: red would make every "no" of a column read as an error.
  if (field.type === 'boolean') {
    if (value === true)
      return <Check role="img" aria-label={t('value.yes')} className="h-4 w-4 text-green-600 dark:text-green-500" />
    if (value === false) return <X role="img" aria-label={t('value.no')} className="h-4 w-4 text-muted-foreground" />
    return <Minus role="img" aria-label={t('value.unset')} className="h-4 w-4 text-muted-foreground" />
  }

  if (value == null || value === '') return <span className="text-muted-foreground">—</span>

  if (field.display === 'changes' && Array.isArray(value)) return <Changes entries={value} entity={record.entityName} t={t} />

  switch (field.type) {
    case 'enum': {
      // A multi-valued enum (array column) is one badge per value; an empty array
      // reads as "no value", like an empty scalar.
      if (Array.isArray(value)) {
        if (value.length === 0) return <span className="text-muted-foreground">—</span>
        return (
          <span className="inline-flex flex-wrap items-center gap-1">
            {value.map((v) => (
              <EnumBadge key={String(v)} value={v} field={field} t={t} />
            ))}
          </span>
        )
      }
      return <EnumBadge value={value} field={field} t={t} />
    }
    case 'date':
      return <>{new Date(value).toLocaleDateString()}</>
    case 'datetime':
      return <>{new Date(value).toLocaleString()}</>
    case 'file': {
      const files = fileItems(value)
      if (files.length === 0) return <span className="text-muted-foreground">—</span>
      return <span title={files.map((f) => f.name).join('\n')}>{files.length === 1 ? files[0].name : files.length}</span>
    }
    case 'image': {
      const url = record.coverUrl ?? (Array.isArray(value) ? value[0]?.url : value)
      return url ? (
        <Picture
          src={absoluteUrl(apiUrl, url)}
          alt=""
          fallback={<FileIcon className="h-8 w-12 rounded" />}
          className={cn(
            'h-8 w-12 rounded',
            field.image?.fit === 'contain' ? 'bg-white object-contain' : 'object-cover'
          )}
        />
      ) : (
        <span className="text-muted-foreground">—</span>
      )
    }
    case 'number':
      return <>{Number(value).toLocaleString(undefined, { maximumFractionDigits: 2 })}</>
    default:
      return typeof value === 'object' ? <>{readableJson(value, '; ')}</> : <>{String(value)}</>
  }
}

interface Change {
  key: string
  old?: unknown
  new?: unknown
  redacted?: boolean
}

/** The entries of a change log row, one field per line: `Price: 10 → 12`. */
function Changes({ entries, entity, t }: { entries: Change[]; entity?: string; t: WidgetProps['t'] }) {
  if (entries.length === 0) return <span className="text-muted-foreground">—</span>
  return (
    <ul className="space-y-0.5">
      {entries.map((change) => (
        <li key={change.key} className="break-words">
          <span className="text-muted-foreground">{t(entity ? `field.${entity}.${change.key}` : change.key)}: </span>
          {change.redacted ? (
            t('value.redacted')
          ) : (
            <>
              {/* No `old` means that it was not captured, which is not an empty value. */}
              {'old' in change && <>{readableJson(change.old, '; ')} → </>}
              {readableJson(change.new, '; ')}
            </>
          )}
        </li>
      ))}
    </ul>
  )
}

/**
 * A JSON value as a reader sees it: a list joined by commas, a map as `key: value` pairs, so an
 * object never reaches the screen as "[object Object]". `pairs` separates the map's entries.
 */
export function readableJson(value: unknown, pairs: string): string {
  if (value == null) return '—'
  if (Array.isArray(value)) return value.length ? value.map((v) => readableJson(v, pairs)).join(', ') : '—'
  if (typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
    return entries.length ? entries.map(([k, v]) => `${k}: ${readableJson(v, pairs)}`).join(pairs) : '—'
  }
  return String(value)
}

/** Ids at or under this length stay whole: a progressive number or a short code reads as it is. */
const SHORT_ID_MAX = 12

/**
 * A field holding an opaque identifier: `id`, any `uuid`, or a plain string whose name ends in
 * `Id` (`subjectId`, `grantId`). A relation is not one: it draws the related record's title.
 */
export function isIdField(field: Pick<ResolvedField, 'name' | 'type'>): boolean {
  if (field.name === 'id' || field.type === 'uuid') return true
  return /[a-z0-9]Id$/.test(field.name) && field.type === 'string'
}

/**
 * An opaque id in a list: its last 8 characters, the whole value on hover and a copy button. The
 * end and not the start: a UUIDv7 opens with its timestamp, alike across rows created together.
 */
export function ShortId({ value, t }: { value: unknown; t: WidgetProps['t'] }) {
  if (value == null || value === '') return <span className="text-muted-foreground">—</span>
  const id = String(value)
  if (id.length <= SHORT_ID_MAX) return <>{id}</>
  return (
    <span className="group inline-flex items-center gap-1 whitespace-nowrap">
      <code className="font-mono text-xs" title={id}>
        …{id.slice(-8)}
      </code>
      <CopyButton value={id} t={t} className="opacity-0 focus-visible:opacity-100 group-hover:opacity-100" />
    </span>
  )
}

/** Copies a value to the clipboard and shows a check for a moment; inert where there is none. */
export function CopyButton({ value, t, className }: { value: string; t: WidgetProps['t']; className?: string }) {
  const [copied, setCopied] = useState(false)
  const copy = async (e: React.MouseEvent) => {
    // Inside a clickable row: copying must not open the record.
    e.stopPropagation()
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      /* clipboard unavailable */
    }
  }
  return (
    <button
      type="button"
      onClick={copy}
      title={t('action.copy')}
      aria-label={t('action.copy')}
      className={cn('inline-flex text-muted-foreground transition-colors hover:text-foreground', className)}
    >
      {copied ? <Check className="size-3.5 text-green-600 dark:text-green-500" /> : <Copy className="size-3.5" />}
    </button>
  )
}

interface ImageItem {
  url: string
  /** Alt text stored alongside the image (see ImageSpec.altField). */
  alt: string
}

/**
 * Images of an image field, in display order, each with its alt text.
 *
 * Two shapes are supported: a gallery (array of items, e.g. VehicleImage rows) and
 * a single image (a URL string on the record, its alt in a sibling column named by
 * `image.altField`). Items are sorted by `position` — the SAME rule the edit widget
 * applies: a backend that eager-loads the relation without an ORDER BY hands them
 * back in arbitrary order, so sorting here is what keeps show and edit in agreement
 * (cover first).
 */
function imageItems(record: Record<string, any>, field: ResolvedField): ImageItem[] {
  const altField = field.image?.altField ?? 'altView'
  const v = record[field.name]
  if (Array.isArray(v) && v.length) {
    return v
      .map((it, i) => ({
        url: it?.url ?? it,
        alt: String(it?.[altField] ?? ''),
        position: it?.position ?? i
      }))
      .filter((it) => Boolean(it.url))
      .sort((a, b) => a.position - b.position)
      .map(({ url, alt }) => ({ url, alt }))
  }
  const alt = String(record[altField] ?? '')
  if (typeof v === 'string' && v) return [{ url: v, alt }]
  if (record.coverUrl) return [{ url: record.coverUrl, alt }]
  return []
}

export function FieldValue({ record, field, t }: CellProps) {
  const apiUrl = useApiUrl()
  const [preview, setPreview] = useState<ImageItem | null>(null)
  // Image/gallery fields render as a thumbnail grid (read-only mirror of the edit
  // widget): same order, same cover badge, plus the alt text as a caption — a
  // reader-visible value, not just an attribute nobody can check without devtools.
  if (field.type === 'file' && !isEmptyValue(record, field)) {
    return <FileList items={fileItems(record[field.name])} t={t} />
  }

  if (field.type === 'image') {
    const items = imageItems(record, field)
    if (!items.length) return <span className="text-muted-foreground">—</span>
    // The first item is the cover only where ordering means that (`cover: 'first'`,
    // the gallery case); a lone single image is not labelled.
    const marksCover = items.length > 1 && field.image?.cover !== 'flag'
    return (
      <>
        <div className="flex flex-wrap gap-2">
          {items.map((it, i) => {
            const src = absoluteUrl(apiUrl, it.url)
            return (
              <figure key={i} className="w-40 space-y-1">
                <div className="relative">
                  <Picture
                    src={src}
                    alt={it.alt}
                    fallback={
                      <div className="flex h-28 w-40 flex-col items-center justify-center rounded-md border">
                        <FileIcon className="size-10 rounded" />
                        <DownloadLink item={{ name: nameOf(it.url) }} src={src} t={t} />
                      </div>
                    }
                    title={t('upload.preview')}
                    onClick={() => setPreview(it)}
                    className={cn(
                      'h-28 w-40 cursor-zoom-in rounded-md border',
                      field.image?.fit === 'contain' ? 'bg-white object-contain p-2' : 'object-cover'
                    )}
                  />
                  {marksCover && i === 0 && (
                    <Badge className="absolute left-1 top-1 gap-1">
                      <Star className="h-3 w-3" /> {t('upload.cover')}
                    </Badge>
                  )}
                </div>
                {it.alt && (
                  <figcaption className="text-xs text-muted-foreground" title={t('upload.alt')}>
                    {it.alt}
                  </figcaption>
                )}
              </figure>
            )
          })}
        </div>
        <ImagePreviewDialog
          open={preview != null}
          onOpenChange={(o) => !o && setPreview(null)}
          src={preview ? absoluteUrl(apiUrl, preview.url) : undefined}
          alt={preview?.alt}
        />
      </>
    )
  }

  // Plain multi-line text keeps its line breaks (whitespace-pre-wrap).
  if (field.type === 'text' || field.type === 'textarea') {
    const text = record[field.name]
    return text != null && text !== '' ? (
      <span className="whitespace-pre-wrap">{String(text)}</span>
    ) : (
      <span className="text-muted-foreground">—</span>
    )
  }

  if (field.type === 'richtext') {
    const html = record[field.name]
    // NOTE: richtext is sanitized server-side before persistence (blueprint §11.2.9).
    // If the engine is pointed at an untrusted backend, wrap this with DOMPurify.
    return html ? (
      <div
        className="prose prose-sm max-w-none"
        // eslint-disable-next-line no-restricted-syntax
        dangerouslySetInnerHTML={{ __html: String(html) }}
      />
    ) : (
      <span className="text-muted-foreground">—</span>
    )
  }
  // A map reads one pair per line on the detail page, where there is room for it.
  if (field.type === 'json' && !field.display) {
    const value = record[field.name]
    return value != null && typeof value === 'object' ? (
      <span className="whitespace-pre-wrap">{readableJson(value, '\n')}</span>
    ) : (
      <FieldCell record={record} field={field} t={t} />
    )
  }

  return <FieldCell record={record} field={field} t={t} />
}
