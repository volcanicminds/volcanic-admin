/**
 * In-memory Refine DataProvider for development without a backend. Honors
 * pagination, sorting and a subset of filters, and expands the vehicle→brand
 * relation on read.
 *
 * Logical groups are evaluated rather than skipped: the omni-search is an `or` group over the
 * manifest's searchable fields now that the backend has no `q` parameter, so a mock that
 * ignored groups would answer every search with the unfiltered list and look like it worked.
 */
import type { CrudFilter, DataProvider } from '@refinedev/core'
import { seed, type Row } from './data'
import { demoAccount } from './mockAuthClient'

// Clone the seed so mutations don't leak across reloads of the module.
const store: Record<string, Row[]> = Object.fromEntries(
  Object.entries(seed).map(([k, rows]) => [k, rows.map((r) => ({ ...r }))])
)

// Phase 1 of a destruction mints a permission that phase 2 hands back (T-10.21). It is kept
// here, by tenant, because the whole point of the flow is that the second call cannot be made
// without the answer of the first.
const issuedTokens = new Map<string, string>()

/** Keeps a change as the backend's tracker does, for the resources the demo tracks. */
function track(resource: string, status: 'create' | 'update' | 'delete', before: Row | undefined, after: Row | undefined) {
  if (!['brand', 'vehicle'].includes(resource)) return
  const contents = Object.entries(status === 'delete' ? {} : (after ?? {}))
    .filter(([key, value]) => !['id', 'createdAt', 'updatedAt'].includes(key) && JSON.stringify(before?.[key]) !== JSON.stringify(value))
    .map(([key, value]) => (before ? { key, old: before[key] ?? null, new: value } : { key, new: value }))
  if (status !== 'delete' && contents.length === 0) return
  const { id: userId, email: actor } = demoAccount()
  const entityId = String((after ?? before)?.id)
  const row = { id: crypto.randomUUID(), createdAt: new Date().toISOString(), actor, status, entityName: resource, entityId, contents }
  store.changeLog = [...(store.changeLog ?? []), { ...row, userId, tokenId: null, impersonationId: null }]
}

function expand(resource: string, row: Row): Row {
  if (resource === 'vehicle' && row.brandId) {
    const brand = store.brand.find((b) => b.id === row.brandId)
    return { ...row, brand: brand ? { id: brand.id, name: brand.name } : undefined }
  }
  return { ...row }
}

/** Where a value falls: a number as it is, a date by its instant. */
const order = (v: unknown) => (typeof v === 'string' && Number.isNaN(Number(v)) ? Date.parse(v) : Number(v))

function matchValue(row: Row, field: string, operator: string, value: any): boolean {
  const v = row[field]
  switch (operator) {
    case 'eq':
      return String(v) === String(value)
    case 'ne':
      return String(v) !== String(value)
    case 'in':
      return (Array.isArray(value) ? value : String(value).split(',')).map(String).includes(String(v))
    case 'overlap':
      return Array.isArray(v) && (value as unknown[]).some((one) => v.includes(one))
    case 'gte':
      return v != null && order(v) >= order(value)
    case 'lte':
      return v != null && order(v) <= order(value)
    case 'gt':
      return v != null && order(v) > order(value)
    case 'lt':
      return v != null && order(v) < order(value)
    case 'contains':
      return String(v ?? '').toLowerCase().includes(String(value).toLowerCase())
    default:
      return true
  }
}

/** Whether one row satisfies one filter, groups included. */
function matches(row: Row, filter: CrudFilter): boolean {
  if (filter.operator === 'or') return (filter.value as CrudFilter[]).some((f) => matches(row, f))
  if (filter.operator === 'and') return (filter.value as CrudFilter[]).every((f) => matches(row, f))

  const { field, operator, value } = filter as { field: string; operator: string; value: any }
  // An empty filter constrains nothing, exactly as the query builder that drops it intends.
  if (value == null || value === '') return true
  return matchValue(row, field, operator, value)
}

function applyFilter(rows: Row[], filter: CrudFilter): Row[] {
  return rows.filter((r) => matches(r, filter))
}

export const mockDataProvider: DataProvider = {
  getApiUrl: () => 'mock://volcanic-admin',

  getList: async ({ resource, pagination, sorters, filters }) => {
    let rows = [...(store[resource] ?? [])]

    for (const f of filters ?? []) rows = applyFilter(rows, f)

    for (const s of [...(sorters ?? [])].reverse()) {
      rows.sort((a, b) => {
        const av = a[s.field]
        const bv = b[s.field]
        if (av === bv) return 0
        const cmp = av > bv ? 1 : -1
        return s.order === 'desc' ? -cmp : cmp
      })
    }

    const total = rows.length
    if (pagination && pagination.mode !== 'off') {
      const { current = 1, pageSize = 20 } = pagination
      rows = rows.slice((current - 1) * pageSize, current * pageSize)
    }

    return { data: rows.map((r) => expand(resource, r)) as any, total }
  },

  getOne: async ({ resource, id }) => {
    const row = (store[resource] ?? []).find((r) => String(r.id) === String(id))
    return { data: (row ? expand(resource, row) : {}) as any }
  },

  getMany: async ({ resource, ids }) => {
    const set = new Set(ids.map(String))
    const rows = (store[resource] ?? []).filter((r) => set.has(String(r.id)))
    return { data: rows.map((r) => expand(resource, r)) as any }
  },

  create: async ({ resource, variables }) => {
    const ts = new Date().toISOString()
    const row: Row = {
      id: crypto.randomUUID(),
      createdAt: ts,
      updatedAt: ts,
      ...(variables as object)
    }
    if (resource === 'newsletter' && !row.subscribedAt) row.subscribedAt = ts
    store[resource] = [...(store[resource] ?? []), row]
    track(resource, 'create', undefined, row)
    return { data: expand(resource, row) as any }
  },

  update: async ({ resource, id, variables }) => {
    const rows = store[resource] ?? []
    const idx = rows.findIndex((r) => String(r.id) === String(id))
    if (idx === -1) {
      // Singleton find-or-create fallback.
      const row: Row = { id: String(id), ...(variables as object), updatedAt: new Date().toISOString() }
      store[resource] = [...rows, row]
      return { data: expand(resource, row) as any }
    }
    const before = rows[idx]
    rows[idx] = { ...before, ...(variables as object), updatedAt: new Date().toISOString() }
    track(resource, 'update', before, rows[idx])
    return { data: expand(resource, rows[idx]) as any }
  },

  deleteOne: async ({ resource, id }) => {
    const rows = store[resource] ?? []
    const idx = rows.findIndex((r) => String(r.id) === String(id))
    const [removed] = idx >= 0 ? rows.splice(idx, 1) : []
    if (removed) track(resource, 'delete', removed, undefined)
    return { data: (removed ?? {}) as any }
  },

  deleteMany: async ({ resource, ids }) => {
    const set = new Set(ids.map(String))
    const removed = (store[resource] ?? []).filter((r) => set.has(String(r.id)))
    store[resource] = (store[resource] ?? []).filter((r) => !set.has(String(r.id)))
    for (const row of removed) track(resource, 'delete', row, undefined)
    return { data: removed as any }
  },

  // Manifest actions (kind:'action') hit their real endpoint via custom().
  custom: async ({ url, method, payload }) => {
    const segs = String(url).split('?')[0].split('/').filter(Boolean)
    const last = segs[segs.length - 1]
    const body = (payload ?? {}) as Record<string, any>
    const stamp = () => new Date().toISOString()

    // ── control plane ────────────────────────────────────────────────────────
    // Platform operators (T-10.20): two segments of prefix, then the id, then the verb.
    if (segs[0] === 'system' && segs[1] === 'users' && segs.length >= 4) {
      const row = (store.systemUser ?? []).find((r) => String(r.id) === String(segs[2]))
      if (!row) throw new Error('Not found')
      if (last === 'block') {
        // The reason travels with the block, which is why the route has a body at all.
        Object.assign(row, { blocked: true, blockedReason: body.reason ?? null, blockedAt: stamp() })
      }
      if (last === 'unblock') Object.assign(row, { blocked: false, blockedReason: null, blockedAt: null })
      if (last === 'reset') {
        row.mfaEnabled = false
        row.updatedAt = stamp()
        return { data: { ok: true } as any }
      }
      row.updatedAt = stamp()
      return { data: { ...row } as any }
    }

    // Destroying a container, in two phases (T-10.21).
    if (segs[0] === 'tenants' && segs.length >= 3) {
      const tenant = (store.tenant ?? []).find((r) => String(r.id) === String(segs[1]))
      if (!tenant) throw new Error('Not found')

      if (last === 'destruction-request') {
        const token = `mock-${Math.random().toString(36).slice(2, 12)}`
        issuedTokens.set(String(tenant.id), token)
        return {
          data: {
            requestId: `req-${tenant.id}`,
            token,
            expiresAt: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
            factor: { method: 'totp' },
            preview: { rowCounts: { user: 42, token: 7, vehicle: 128, tracking: 3910 } },
            warning: 'Destroying a container does not remove it from backups taken before now.'
          } as any
        }
      }

      if (last === 'data' && String(method).toLowerCase() === 'delete') {
        // The same three refusals the controller makes, in the same order, so the console is
        // exercised against failure and not only against the happy path.
        if (!body.token || body.token !== issuedTokens.get(String(tenant.id))) {
          throw new Error('That destruction token is not usable')
        }
        if (String(body.slug) !== String(tenant.slug)) throw new Error('The slug does not match the tenant')
        if (!String(body.otp ?? '').trim()) throw new Error('That second factor is not valid')
        issuedTokens.delete(String(tenant.id))
        store.tenant = (store.tenant ?? []).filter((r) => String(r.id) !== String(tenant.id))
        return { data: { id: tenant.id, exported: { at: stamp() } } as any }
      }

      if (last === 'suspend') {
        Object.assign(tenant, { status: 'suspended', updatedAt: stamp() })
        return { data: { ...tenant } as any }
      }
      if (last === 'restore') {
        Object.assign(tenant, { status: 'active', updatedAt: stamp() })
        return { data: { ...tenant } as any }
      }
      if (last === 'exports') return { data: { id: tenant.id, exportedAt: stamp() } as any }
    }

    // The files of a vehicle: /vehicles/:id/<images|documents>, then `reorder` or the id of one.
    if (segs[0] === 'vehicles' && ['images', 'documents'].includes(segs[2])) {
      const row = (store.vehicle ?? []).find((r) => String(r.id) === segs[1])
      if (!row) throw new Error('Not found')
      const list = (row[segs[2]] ?? []) as Row[]
      const verb = String(method).toLowerCase()
      if (payload instanceof FormData) {
        const sent = (payload.getAll('files') as File[]).map((file, i) => ({
          id: crypto.randomUUID(),
          url: URL.createObjectURL(file),
          name: file.name,
          type: file.type,
          size: file.size,
          position: list.length + i
        }))
        row[segs[2]] = [...list, ...sent]
      } else if (last === 'reorder') {
        const order = (body.order as string[]).map((one) => list.find((it) => String(it.id) === one))
        row[segs[2]] = order.flatMap((it, position) => (it ? [{ ...it, position }] : []))
      } else if (verb === 'delete') {
        row[segs[2]] = list.filter((it) => String(it.id) !== last)
      } else {
        row[segs[2]] = list.map((it) => (String(it.id) === last ? { ...it, ...body } : it))
      }
      row.updatedAt = stamp()
      return { data: row[segs[2]] as any }
    }

    // status workflow: /<plural>/:id/status
    if (last === 'status' && segs.length >= 3) {
      const id = segs[segs.length - 2]
      const row = (store.vehicle ?? []).find((r) => String(r.id) === String(id))
      if (row) {
        const before = { ...row }
        Object.assign(row, body, { updatedAt: stamp() })
        track('vehicle', 'update', before, row)
      }
      return { data: (row ? expand('vehicle', row) : {}) as any }
    }

    // export: /<plural>/export → return the rows for client-side download
    if (last === 'export') {
      const seg = segs[segs.length - 2] ?? ''
      const resource = store[seg] ? seg : store[seg.replace(/s$/, '')] ? seg.replace(/s$/, '') : seg
      return { data: (store[resource] ?? []) as any }
    }

    return { data: {} as any }
  }
}
