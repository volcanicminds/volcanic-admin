import { createElement } from 'react'
import { Refine } from '@refinedev/core'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { FieldCell, ShortId, isEmptyValue, isIdField, readableJson } from '@/ui/widgets/display'
import type { ResolvedField } from '@/engine'

const t = (key?: string) => key ?? ''

describe('readableJson', () => {
  it('reads a map as its pairs and a list as its items, never as [object Object]', () => {
    expect(readableJson({ department: ['management'], site: ['to', 'mi'] }, '; ')).toBe(
      'department: management; site: to, mi'
    )
    expect(readableJson(['admin', 'staff'], '; ')).toBe('admin, staff')
  })

  it('shows an empty map or list as no value', () => {
    expect(readableJson({}, '; ')).toBe('—')
    expect(readableJson([], '; ')).toBe('—')
  })
})

describe('ShortId', () => {
  const render = (value: unknown) => renderToStaticMarkup(createElement(ShortId, { value, t }))

  it('shows the last 8 characters of a long id, with the whole value on hover and a copy button', () => {
    const html = render('01a20a13-5eeb-7000-91cd-d95e648a9f7d')
    expect(html).toContain('…648a9f7d')
    expect(html).toContain('title="01a20a13-5eeb-7000-91cd-d95e648a9f7d"')
    expect(html).toContain('aria-label="action.copy"')
  })

  it('keeps a short id whole', () => {
    expect(render('INV-2026-42')).toBe('INV-2026-42')
    expect(render(42)).toBe('42')
  })
})

describe('isEmptyValue', () => {
  const field = (name: string, type: ResolvedField['type'], extra: Partial<ResolvedField> = {}): ResolvedField => ({
    name,
    type,
    ...extra
  })

  it('counts a missing value, an empty string, list or map as empty', () => {
    const record = { a: null, b: '', c: [], d: {} }
    for (const name of ['a', 'b', 'c', 'd', 'missing']) expect(isEmptyValue(record, field(name, 'string'))).toBe(true)
  })

  it('keeps a false boolean and a zero as values', () => {
    expect(isEmptyValue({ blocked: false }, field('blocked', 'boolean'))).toBe(false)
    expect(isEmptyValue({ version: 0 }, field('version', 'number'))).toBe(false)
  })

  it('reads a relation through its expanded record or its foreign key', () => {
    const brand = field('brand', 'relation', { relation: { resource: 'brand', foreignKey: 'brandId' } })
    expect(isEmptyValue({ brandId: 'b1' }, brand)).toBe(false)
    expect(isEmptyValue({ brandId: null }, brand)).toBe(true)
  })

  it('counts an image field without images as empty', () => {
    expect(isEmptyValue({ cover: '' }, field('cover', 'image'))).toBe(true)
    expect(isEmptyValue({ cover: '/a.png' }, field('cover', 'image'))).toBe(false)
  })
})

describe('isIdField', () => {
  it('takes id, any uuid and a plain string named *Id, never a relation or a word ending in id', () => {
    expect(isIdField({ name: 'id', type: 'uuid' })).toBe(true)
    expect(isIdField({ name: 'sid', type: 'uuid' })).toBe(true)
    expect(isIdField({ name: 'sid', type: 'string' })).toBe(false)
    expect(isIdField({ name: 'subjectId', type: 'string' })).toBe(true)
    expect(isIdField({ name: 'grantId', type: 'uuid' })).toBe(true)
    expect(isIdField({ name: 'ownerId', type: 'relation' })).toBe(false)
    expect(isIdField({ name: 'paid', type: 'string' })).toBe(false)
    expect(isIdField({ name: 'Id', type: 'string' })).toBe(false)
  })
})

describe('the changes of a log row', () => {
  const field = { name: 'contents', type: 'json', display: 'changes' } as unknown as ResolvedField
  const render = (contents: unknown[]) => {
    const cell = createElement(FieldCell, { record: { entityName: 'vehicle', contents }, field, t })
    const dataProvider = { getApiUrl: () => '', getList: async () => ({ data: [], total: 0 }) } as never
    const text = renderToStaticMarkup(createElement(Refine, { dataProvider, options: { disableTelemetry: true } }, cell))
    return [...text.matchAll(/<li[^>]*>(.*?)<\/li>/g)].map((m) => m[1].replace(/<[^>]+>/g, ''))
  }

  it('read as the old value and the new one, under the label of the field', () => {
    expect(render([{ key: 'price', old: 10, new: 12 }, { key: 'tag', old: null, new: 'x' }])).toEqual([
      'field.vehicle.price: 10 → 12',
      'field.vehicle.tag: — → x'
    ])
  })

  it('claim no old value that was not captured, and no value of a secret', () => {
    expect(render([{ key: 'price', new: 12 }, { key: 'password', redacted: true }])).toEqual([
      'field.vehicle.price: 12',
      'field.vehicle.password: value.redacted'
    ])
  })
})
