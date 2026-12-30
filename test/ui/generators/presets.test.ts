import { beforeEach, describe, expect, it } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import type { ResolvedField, ResourceModel } from '@/engine'
import { PresetChips } from '@/ui/generators/FilterPresets'
import { presetsKey, readPresets, sameFilters, withPreset } from '@/ui/generators/presets'
import { openPage } from '../../helpers/browser'

const fields: ResolvedField[] = [
  { name: 'status', type: 'enum', label: 'Status', options: [{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }] },
  { name: 'price', type: 'number', label: 'Price' }
]
const model = {
  spec: { name: 'cars' },
  field: (name: string) => fields.find((f) => f.name === name)
} as unknown as ResourceModel
const key = presetsKey('cars')

describe('saved filters', () => {
  beforeEach(() => void openPage())

  it('reads back what was stored, less the fields the manifest no longer has', () => {
    localStorage.setItem(
      key,
      JSON.stringify([
        { name: 'Cheap', filters: { price: { max: '10' }, gone: ['x'] } },
        { name: 'Orphan', filters: { gone: ['x'] } },
        { name: 'Empty', filters: { status: [], price: { min: '' } } },
        { filters: { status: ['a'] } },
        null
      ])
    )
    expect(readPresets(model, key)).toEqual([{ name: 'Cheap', filters: { price: { max: '10' } } }])
  })

  it('takes a slot that is not a list of presets for an empty one', () => {
    for (const stored of ['{', '{}', '"x"', 'null']) {
      localStorage.setItem(key, stored)
      expect(readPresets(model, key)).toEqual([])
    }
  })

  it('keeps the presets of each tenant apart', () => {
    expect(presetsKey('cars', 't1')).not.toBe(presetsKey('cars', 't2'))
  })

  it('replaces a preset saved again under its name, in its place', () => {
    const a = { name: 'Cheap', filters: { price: { max: '10' } } }
    const b = { name: 'Live', filters: { status: ['a'] } }
    const again = { name: 'cheap', filters: { price: { max: '5' } } }
    expect(withPreset([a, b], again)).toEqual([again, b])
    expect(withPreset([a], b)).toEqual([a, b])
  })

  it('knows the preset in force whatever the order of its values and the leftovers of the draft', () => {
    expect(sameFilters(model, { status: ['b', 'a'], price: { min: '' } }, { status: ['a', 'b'] })).toBe(true)
    expect(sameFilters(model, { status: ['a'] }, { status: ['a', 'b'] })).toBe(false)
  })

  it('marks the chip in force as pressed', () => {
    const api = {
      presets: [
        { name: 'Cheap', filters: { price: { max: '10' } } },
        { name: 'Live', filters: { status: ['a'] } }
      ],
      save: () => {},
      remove: () => {}
    }
    const html = renderToStaticMarkup(
      createElement(PresetChips, { model, draft: { status: ['a'] }, setDraft: () => {}, api, t: (k?: string) => k ?? '' })
    )
    expect(html.match(/aria-pressed="\w+"/g)).toEqual(['aria-pressed="false"', 'aria-pressed="true"'])
  })
})
