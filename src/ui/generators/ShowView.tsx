/**
 * Generated detail (show) view. Renders the record as grouped read-only fields,
 * reusing the form sections for layout coherence with edit.
 */
import { useState } from 'react'
import { useOne, useNavigation } from '@refinedev/core'
import { useParams } from 'react-router'
import { Pencil, ArrowLeft } from 'lucide-react'
import { Button } from '@/ui/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/ui/components/ui/card'
import { useT } from '@/engine'
import type { ResolvedField, ResourceModel } from '@/engine'
import { cn } from '@/lib/utils'
import { FieldHint } from '@/ui/components/FieldHint'
import { FieldValue, isEmptyValue } from '@/ui/widgets/display'
import { DetailActions, RecordMeta, recordTitle } from './detail'
import { detailColumns, detailGridClass, fieldSpanClass, PAGE_BAR } from './layout'
import { useRecordDocumentTitle } from './documentTitle'

/** Fields the meta strip draws when the record has them, so the sections skip them. */
const META_FIELDS = new Set(['id', 'createdAt', 'updatedAt'])

/**
 * Values that need the room of their cell, so their label sits above them, not beside: prose,
 * images, and a filled JSON map, drawn one `key: value` per line (a JSON list reads as one line).
 */
function stacked(field: ResolvedField, value: unknown): boolean {
  if (field.type === 'json') {
    return value != null && typeof value === 'object' && !Array.isArray(value) && Object.keys(value).length > 0
  }
  return ['text', 'richtext', 'image', 'file'].includes(field.type)
}

export function ShowView({ model }: { model: ResourceModel }) {
  const t = useT()
  const { id } = useParams()
  const { spec } = model
  const { list, edit } = useNavigation()
  const [showEmpty, setShowEmpty] = useState(false)

  const { data, isLoading } = useOne({ resource: spec.name, id })
  const record = data?.data

  // Browser tab title: "<singular label> <record title>", e.g. "Veicolo BMW 320".
  useRecordDocumentTitle(model, record)

  // A write-only field has no value to read back, and a meta field already sits in the strip.
  const shown = (field: ResolvedField) =>
    !field.writeOnly && !(META_FIELDS.has(field.name) && record?.[field.name] != null)
  const sections = (
    model.formSections.length > 0 ? model.formSections : [{ group: 'default', fields: model.fields }]
  ).map((section) => ({ ...section, fields: section.fields.filter(shown) }))
  const emptyCount = record
    ? sections.reduce((n, s) => n + s.fields.filter((f) => isEmptyValue(record, f)).length, 0)
    : 0

  const title = recordTitle(model, record) || t(spec.label.singular)

  return (
    <div className="space-y-6">
      {/* Title + actions stay pinned while the record scrolls. */}
      <div className={`${PAGE_BAR.top} flex items-center justify-between gap-4`}>
        <h1 className="text-2xl font-semibold">{isLoading ? '…' : title}</h1>
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="outline" onClick={() => list(spec.name)}>
            <ArrowLeft /> {t('action.back')}
          </Button>
          <DetailActions model={model} record={record} id={id}>
            {model.hasAction('update') && (
              <Button onClick={() => id && edit(spec.name, id)}>
                <Pencil /> {t('action.edit')}
              </Button>
            )}
          </DetailActions>
        </div>
      </div>

      {record && (
        <RecordMeta
          record={record}
          extra={
            emptyCount > 0 && (
              <Button
                variant="ghost"
                size="sm"
                className="h-7 px-2 text-xs"
                aria-pressed={showEmpty}
                onClick={() => setShowEmpty((v) => !v)}
              >
                {showEmpty ? t('detail.hideEmpty') : t('detail.showEmpty', { count: emptyCount })}
              </Button>
            )
          }
        />
      )}

      {record &&
        sections.map((section) => {
          const cols = detailColumns(section.columns ?? model.formColumns)
          const fields = showEmpty ? section.fields : section.fields.filter((f) => !isEmptyValue(record, f))
          if (!fields.length) return null
          return (
            <Card key={section.group}>
              {section.group !== 'default' && (
                <CardHeader>
                  <CardTitle className="text-base">{t(section.label ?? `group.${section.group}`)}</CardTitle>
                </CardHeader>
              )}
              <CardContent className="pt-6">
                <dl className={detailGridClass(cols)}>
                  {fields.map((field) => {
                    const label = t(field.label ?? `field.${spec.name}.${field.name}`)
                    return (
                    <div
                      key={field.name}
                      className={cn(
                        stacked(field, record[field.name])
                          ? 'space-y-1'
                          : 'grid grid-cols-[minmax(0,min(10rem,40%))_minmax(0,1fr)] items-baseline gap-x-3',
                        fieldSpanClass(field, cols)
                      )}
                    >
                      <dt className="text-sm text-muted-foreground">
                        {label}
                        {field.hint && <FieldHint hint={field.hint} label={label} className="-my-1.5 ml-1 align-middle" />}
                      </dt>
                      <dd className="min-w-0 break-words text-sm">
                        <FieldValue record={record} field={field} t={t} />
                      </dd>
                    </div>
                    )
                  })}
                </dl>
              </CardContent>
            </Card>
          )
        })}
    </div>
  )
}
