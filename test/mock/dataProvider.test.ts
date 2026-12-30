import type { CrudFilters } from '@refinedev/core'
import { describe, expect, it } from 'vitest'
import { mockDataProvider } from '@/mock/mockDataProvider'

const total = async (resource: string, filters: CrudFilters) => (await mockDataProvider.getList({ resource, filters })).total

describe('the filters of the demo', () => {
  it('compares dates by their instant', async () => {
    const all = await total('newsletter', [])
    const since = (value: string) => total('newsletter', [{ field: 'subscribedAt', operator: 'gte', value }])
    expect(await since('2000-01-01T00:00:00Z')).toBe(all)
    expect(await since('2999-01-01T00:00:00Z')).toBe(0)
  })

  it('compares numbers as numbers', async () => {
    const upTo = (value: number) => total('vehicle', [{ field: 'monthlyVatExcl', operator: 'lte', value }])
    expect(await upTo(1)).toBe(0)
    expect(await upTo(1000)).toBeGreaterThan(0)
  })
})

describe('the change log of the demo', () => {
  it('keeps who changed what, with the old value and the new one', async () => {
    const list = async () => (await mockDataProvider.getList({ resource: 'changeLog' })).data as any[]
    const before = await list()
    const { data: brand } = await mockDataProvider.create({ resource: 'brand', variables: { name: 'Lancia' } })
    await mockDataProvider.update({ resource: 'brand', id: brand.id!, variables: { name: 'Lancia Auto' } })
    await mockDataProvider.deleteOne({ resource: 'brand', id: brand.id! })
    const added = (await list()).slice(before.length)
    expect(added.map((row) => [row.actor, row.status, row.entityId])).toEqual([
      ['admin@acme.example', 'create', brand.id],
      ['admin@acme.example', 'update', brand.id],
      ['admin@acme.example', 'delete', brand.id]
    ])
    expect(added[1].contents).toEqual([{ key: 'name', old: 'Lancia', new: 'Lancia Auto' }])
  })
})
