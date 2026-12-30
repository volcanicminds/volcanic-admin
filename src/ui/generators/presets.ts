/**
 * Named filters of a list, kept on the device (`localStorage`). A slot per resource and tenant: a
 * relation filter holds record ids, which mean nothing in another tenant.
 */
import { useMemo, useState } from 'react'
import { useTenant, type ResourceModel } from '@/engine'
import { activeFilters, toCrudFilters, type FilterDraft } from './FilterBar'
import { knownFilters } from './listState'

export interface FilterPreset {
  name: string
  filters: FilterDraft
}

export interface FilterPresetsApi {
  presets: FilterPreset[]
  /** Keeps the filters under a name; one that exists already, whatever its case, is replaced. */
  save: (name: string, filters: FilterDraft) => void
  remove: (name: string) => void
}

export const PRESET_NAME_MAX = 40

export const presetsKey = (resource: string, tenant?: string) =>
  `volcanic.admin.list.${resource}.presets${tenant ? `.${tenant}` : ''}`

const sameName = (a: string, b: string) => a.localeCompare(b, undefined, { sensitivity: 'accent' }) === 0

/** What is stored, less what the manifest no longer has: a preset left with no filter is not offered. */
export function readPresets(model: ResourceModel, key: string): FilterPreset[] {
  let raw: unknown
  try {
    raw = JSON.parse(localStorage.getItem(key) ?? '[]')
  } catch {
    return []
  }
  if (!Array.isArray(raw)) return []
  return raw.flatMap((p: { name?: unknown; filters?: unknown } | null) => {
    if (typeof p?.name !== 'string' || !p.name) return []
    const filters = activeFilters(model, knownFilters(model, p.filters))
    return Object.keys(filters).length > 0 ? [{ name: p.name, filters }] : []
  })
}

export function withPreset(presets: FilterPreset[], preset: FilterPreset): FilterPreset[] {
  const at = presets.findIndex((p) => sameName(p.name, preset.name))
  return at < 0 ? [...presets, preset] : presets.map((p, i) => (i === at ? preset : p))
}

/** Whether two drafts ask the same question, whatever the order the values were ticked in. */
export function sameFilters(model: ResourceModel, a: FilterDraft, b: FilterDraft): boolean {
  const question = (draft: FilterDraft) =>
    toCrudFilters(model, draft)
      .map((f) => JSON.stringify(Array.isArray(f.value) ? { ...f, value: [...f.value].sort() } : f))
      .sort()
      .join()
  return question(a) === question(b)
}

export function useFilterPresets(model: ResourceModel): FilterPresetsApi {
  const { currentTenantId } = useTenant()
  const key = presetsKey(model.spec.name, currentTenantId)
  const [version, setVersion] = useState(0)
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `version` is what a write changes
  const presets = useMemo(() => readPresets(model, key), [model, key, version])

  const write = (next: FilterPreset[]) => {
    try {
      localStorage.setItem(key, JSON.stringify(next))
    } catch {
      // Private mode or quota: the filters still apply, they just are not kept.
    }
    setVersion((v) => v + 1)
  }

  return {
    presets,
    save: (name, filters) => {
      const trimmed = name.trim().slice(0, PRESET_NAME_MAX)
      // Read again: another tab may have written since.
      if (trimmed) write(withPreset(readPresets(model, key), { name: trimmed, filters: activeFilters(model, filters) }))
    },
    remove: (name) => write(readPresets(model, key).filter((p) => p.name !== name))
  }
}
