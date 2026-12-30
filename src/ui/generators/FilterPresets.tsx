/** The saved filters of a list: a chip each in the toolbar, and their upkeep in the Filters dialog. */
import { useState } from 'react'
import { X } from 'lucide-react'
import type { ResourceModel } from '@/engine'
import { Button } from '@/ui/components/ui/button'
import { Input } from '@/ui/components/ui/input'
import { activeFilters, type FilterDraft } from './FilterBar'
import { PRESET_NAME_MAX, sameFilters, type FilterPresetsApi } from './presets'

type Translate = (key?: string, vars?: Record<string, string | number>) => string

interface PresetProps {
  model: ResourceModel
  draft: FilterDraft
  api: FilterPresetsApi
  t: Translate
}

/** One click applies a preset; a click on the one in force takes its filters off. */
export function PresetChips({ model, draft, setDraft, api, t }: PresetProps & { setDraft: (d: FilterDraft) => void }) {
  if (api.presets.length === 0) return null
  return (
    <div role="group" aria-label={t('filter.presets')} className="flex flex-wrap items-center gap-1.5">
      {api.presets.map((preset) => {
        const active = sameFilters(model, draft, preset.filters)
        return (
          <Button
            key={preset.name}
            type="button"
            size="sm"
            variant={active ? 'default' : 'outline'}
            aria-pressed={active}
            title={preset.name}
            className="max-w-[14rem]"
            onClick={() => setDraft(active ? {} : preset.filters)}
          >
            <span className="truncate">{preset.name}</span>
          </Button>
        )
      })}
    </div>
  )
}

/** Names the filters in force and lists what is saved already. */
export function PresetEditor({ model, draft, api, t }: PresetProps) {
  const [name, setName] = useState('')
  const active = Object.keys(activeFilters(model, draft)).length > 0
  if (!active && api.presets.length === 0) return null
  return (
    <div className="space-y-2 border-t pt-4">
      <div className="text-sm font-medium">{t('filter.presets')}</div>
      {api.presets.length > 0 && (
        <ul className="flex flex-wrap gap-1.5">
          {api.presets.map((preset) => (
            <li key={preset.name} className="flex max-w-full items-center gap-1 rounded-md border pl-2.5 text-sm">
              <span className="truncate">{preset.name}</span>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                className="h-7 w-7 shrink-0"
                aria-label={t('filter.preset.remove', { name: preset.name })}
                title={t('filter.preset.remove', { name: preset.name })}
                onClick={() => api.remove(preset.name)}
              >
                <X />
              </Button>
            </li>
          ))}
        </ul>
      )}
      {active && (
        <form
          className="flex items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            api.save(name, draft)
            setName('')
          }}
        >
          <Input
            aria-label={t('filter.preset.name')}
            placeholder={t('filter.preset.name')}
            maxLength={PRESET_NAME_MAX}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <Button type="submit" variant="secondary" size="sm" disabled={!name.trim()}>
            {t('filter.preset.save')}
          </Button>
        </form>
      )}
    </div>
  )
}
