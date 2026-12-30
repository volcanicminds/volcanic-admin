/**
 * What a generated form draws and what it sends, for each of its two modes.
 */
import type { FormSection, ResolvedField } from '@/engine'
import { emptyToNull, formFieldName } from '@/ui/widgets/inputs'

export type FormAction = 'create' | 'edit'

/** Image/file fields with their own endpoints: uploaded out-of-band, never part of the body. */
export function hasUpload(field: ResolvedField): boolean {
  return (field.type === 'image' || field.type === 'file') && Boolean(field.image?.endpoints?.upload)
}

/** Whether the write body of this mode takes the field (`settableOn` says when only one does). */
export function isSettable(field: ResolvedField, action: FormAction): boolean {
  return !field.readOnly && (!field.settableOn || field.settableOn === action)
}

/** The field as the form of this mode draws it, or null when it does not. */
export function formField(field: ResolvedField, action: FormAction): ResolvedField | null {
  if (field.form?.visibleOn && field.form.visibleOn !== action) return null
  if (isSettable(field, action)) return field
  // Nothing to show before the record exists, nor for a value that is never read back.
  if (action === 'create' || field.writeOnly) return null
  return { ...field, readOnly: true }
}

/** The sections of the form of this mode, without the ones it leaves empty. */
export function formSectionsFor(sections: FormSection[], action: FormAction): FormSection[] {
  return sections
    .map((section) => ({
      ...section,
      fields: section.fields
        .map((field) => formField(field, action))
        .filter((field): field is ResolvedField => field !== null)
    }))
    .filter((section) => section.fields.length > 0)
}

/** The body of a save: the settable fields of the form, by the name the server knows them with. */
export function formPayload(
  fields: ResolvedField[],
  values: Record<string, unknown>,
  action: FormAction
): Record<string, unknown> {
  const payload: Record<string, unknown> = {}
  for (const field of fields) {
    if (hasUpload(field)) {
      // The alt text of a single image is a plain column of the record, edited inside the upload
      // widget. That of a gallery is saved through the image `update` endpoint.
      const alt = field.image?.multiple ? undefined : field.image?.altField
      if (alt && alt in values) payload[alt] = values[alt] === '' ? null : values[alt]
      continue
    }
    if (field.readOnly) continue
    const key = formFieldName(field)
    // A blank here is a value the person was never shown, so it is not one they emptied.
    const blank = values[key] === '' || values[key] === null
    if (blank && field.writeOnly) continue
    // Nothing to clear yet, and a body often takes an object and no null: the server's default holds.
    if (blank && field.type === 'json' && action === 'create') continue
    if (key in values) payload[key] = emptyToNull(field, values[key])
  }
  return payload
}

/**
 * The condition of an update: a record with a numeric read-only `version` is saved with the one it
 * had when the form was filled, and the server refuses the save (409 `VERSION_CONFLICT`) when
 * somebody changed it since. A `version` the form edits is a value like any other.
 */
export function versionCondition(
  fields: ResolvedField[],
  record: Record<string, unknown> | undefined
): { version?: number } {
  const field = fields.find((f) => f.name === 'version')
  const version = record?.version
  const counts = field?.readOnly && (field.type === 'number' || field.type === 'integer')
  return counts && Number.isSafeInteger(version) ? { version: version as number } : {}
}
