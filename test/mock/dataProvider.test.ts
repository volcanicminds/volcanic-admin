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
