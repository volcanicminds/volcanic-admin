/**
 * The "Clone" action: a record's writable values, stashed in react-router location
 * state for the create form to pre-fill from. Router state is cleared on the next
 * navigation, so a cloned seed never leaks into an unrelated "New" form.
 */
import type { ResourceModel } from '@/engine'
import { formFieldName } from '@/ui/widgets/inputs'
import { hasUpload, isSettable } from './formFields'

export const CLONE_STATE_KEY = 'volcanicCloneSeed'

/** Writable form values to carry into a pre-filled create form. Mirrors the
 * AutoForm payload rules: skip the fields a create does not take and image/file
 * fields handled out-of-band (their binaries can't be cloned by copying values).
 * Relations map to their foreign key via formFieldName. Finally `spec.cloneReset`
 * forces any per-resource values (e.g. status → draft) over the copied ones. */
export function buildCloneSeed(model: ResourceModel, record: Record<string, any>): Record<string, unknown> {
  const seed: Record<string, unknown> = {}
  for (const section of model.formSections) {
    for (const field of section.fields) {
      if (!isSettable(field, 'create') || hasUpload(field)) continue
      const key = formFieldName(field)
      if (record[key] !== undefined) seed[key] = record[key]
    }
  }
  return { ...seed, ...(model.spec.cloneReset ?? {}) }
}
