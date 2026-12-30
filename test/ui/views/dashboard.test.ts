import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { interpretManifest } from '@/engine/interpreter'
import { mergeManifest } from '@/engine/merge'
import type { DashboardSpec } from '@/engine'
import { bucketsOf, canOpenList, widgetDraft } from '@/ui/views/dashboard'
import { cap, manifest, resource } from '../../helpers/manifest'

// The browser's zone, with summer time: an offset of zero would hide a month cut in the wrong place.
const zone = process.env.TZ
beforeAll(() => void (process.env.TZ = 'Europe/Rome'))
afterAll(() => void (process.env.TZ = zone))
afterEach(() => void vi.restoreAllMocks())

const cars = resource({
  name: 'car',
  capabilities: [cap('list')],
  fields: [
    { name: 'status', type: 'enum', filterable: true, enum: [{ value: 'draft', label: 'enum.draft' }, { value: 'live', label: 'enum.live' }] },
    { name: 'visible', type: 'boolean', filterable: true },
    { name: 'soldOn', type: 'date', filterable: true },
    { name: 'createdAt', type: 'datetime' },
    { name: 'name', type: 'string' }
  ]
})
const dashboardOf = (spec: DashboardSpec) =>
  interpretManifest(mergeManifest(manifest({ resources: [cars] }), { dashboard: spec })).dashboard!
const chart = (by: string, more = {}) => dashboardOf({ widgets: [{ kind: 'chart', resource: 'car', by, ...more }] }).widgets[0]!

describe('the declared dashboard', () => {
  it('is absent when the project declares none', () => {
    expect(interpretManifest(manifest({ resources: [cars] })).dashboard).toBeUndefined()
  })

  it('leaves out, and reports, a widget it cannot draw, and keeps the others', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { widgets } = dashboardOf({
      widgets: [
        { kind: 'stat', resource: 'boat' },
        { kind: 'stat', resource: 'car', filters: { colour: ['red'] } },
        { kind: 'chart', resource: 'car', by: 'name' },
        { kind: 'stat', resource: 'car' }
      ]
    })
    expect(widgets).toHaveLength(1)
    expect(warn).toHaveBeenCalledTimes(3)
  })

  it('keeps the spans within its columns', () => {
    const { columns, widgets } = dashboardOf({ columns: 1, widgets: [{ kind: 'chart', resource: 'car', by: 'status', colSpan: 3 }] })
    expect([columns, widgets[0]!.colSpan]).toEqual([1, 1])
  })
})

describe('the bars of a chart', () => {
  it('has one per option, each under the filters of the widget', () => {
    expect(bucketsOf(chart('status', { filters: { visible: true } }), 'en').map((b) => b.filters)).toEqual([
      { visible: 'true', status: ['draft'] },
      { visible: 'true', status: ['live'] }
    ])
  })

  it('cuts the months in the zone of the reader, across a change of year and of clock', () => {
    const now = new Date('2027-01-15T12:00:00Z')
    expect(bucketsOf(chart('createdAt', { months: 2 }), 'en', now).map((b) => b.filters.createdAt)).toEqual([
      { min: '2026-11-30T23:00:00.000Z', max: '2026-12-31T22:59:59.999Z' },
      { min: '2026-12-31T23:00:00.000Z', max: '2027-01-31T22:59:59.999Z' }
    ])
    expect(bucketsOf(chart('createdAt', { months: 1 }), 'en', new Date('2027-03-31T12:00:00Z'))[0]!.filters.createdAt).toEqual({
      min: '2027-02-28T23:00:00.000Z',
      max: '2027-03-31T21:59:59.999Z'
    })
  })

  it('sends a calendar date as a day', () => {
    expect(bucketsOf(chart('soldOn', { months: 1 }), 'en', new Date(2028, 1, 10))[0]!.filters.soldOn).toEqual({
      min: '2028-02-01',
      max: '2028-02-29'
    })
  })
})

describe('opening the list behind a number', () => {
  it('is offered only where the filters of the list can show the question', () => {
    const { model } = chart('status')
    expect(canOpenList(model, {})).toBe(true)
    expect(canOpenList(model, widgetDraft({ visible: false }))).toBe(true)
    expect(canOpenList(model, { createdAt: { min: 'x' } })).toBe(false)
  })
})
