import type { CrudFilters } from '@refinedev/core'
import { describe, expect, it } from 'vitest'
import { mockDataProvider } from '@/mock/mockDataProvider'
import { sendJson, uploadFiles } from '@/ui/widgets/upload/rest'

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

describe('the files of a vehicle of the demo', () => {
  it('are added, reordered and removed on their own routes', async () => {
    const provider = mockDataProvider
    const { id } = (await provider.getList({ resource: 'vehicle' })).data[0] as any
    const documents = async () => ((await provider.getOne({ resource: 'vehicle', id })).data as any).documents ?? []
    const before = (await documents()).length
    const files = [new File(['a'], 'a.pdf', { type: 'application/pdf' }), new File(['bc'], 'b.heic')]
    await uploadFiles(provider, `/vehicles/${id}/documents`, files)
    const [a, b] = (await documents()).slice(before)
    expect([a.name, a.type, a.size, b.name, b.size]).toEqual(['a.pdf', 'application/pdf', 1, 'b.heic', 2])
    await sendJson(provider, 'PUT', `/vehicles/${id}/documents/reorder`, { order: [b.id, a.id] })
    expect((await documents()).map((it: any) => it.name)).toEqual(['b.heic', 'a.pdf'])
    await sendJson(provider, 'DELETE', `/vehicles/${id}/documents/${a.id}`)
    await sendJson(provider, 'DELETE', `/vehicles/${id}/documents/${b.id}`)
    expect(await documents()).toEqual([])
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
