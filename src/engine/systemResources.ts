/**
 * How the logs every volcanic-backend describes on its own are drawn: newest first, who and when
 * before the ids, the closed vocabularies as filters. Defaults, not overrides: each one fills what
 * the manifest leaves unsaid, and the project's `ManifestOverrides` are applied after.
 */
import type { FieldSpec, Manifest, ResourceSpec } from './types/manifest.js'

interface LogView {
  /** The field that says when: the default sort, and a range filter. */
  when: string
  columns: string[]
  /** Fields offered in the Filters dialog. */
  filters: string[]
  search: string[]
  fields?: Record<string, Partial<FieldSpec>>
}

const ACCESS: LogView = {
  when: 'occurredAt',
  columns: ['occurredAt', 'event', 'outcome', 'code', 'methods', 'provider', 'subjectId', 'ip'],
  filters: ['outcome'],
  search: ['event', 'code', 'subjectId']
}

const LOGS: Record<string, LogView> = {
  changeLog: {
    when: 'createdAt',
    columns: ['createdAt', 'actor', 'status', 'entityName', 'entityId', 'contents'],
    filters: ['status'],
    search: ['entityName', 'entityId'],
    // `actor` is a name resolved when the log is read: no column to sort by.
    fields: { contents: { display: 'changes' }, actor: { sortable: false } }
  },
  governanceLog: {
    when: 'occurredAt',
    columns: ['occurredAt', 'action', 'outcome', 'actorKind', 'actorId', 'targetId', 'detail'],
    filters: ['outcome', 'actorKind'],
    search: ['action', 'actorId', 'targetId']
  },
  accessLog: ACCESS,
  systemAccessLog: ACCESS
}

function withLogView(r: ResourceSpec, view: LogView): ResourceSpec {
  const names = new Set(r.fields.map((f) => f.name))
  // A project's own resource may carry the name of a log: without its columns it is not one.
  if (!view.columns.every((name) => names.has(name))) return r
  const table = r.list?.table
  return {
    ...r,
    icon: r.icon ?? 'history',
    defaultSort: r.defaultSort ?? [{ field: view.when, order: 'desc' }],
    search: r.search ?? { fields: view.search, operator: 'containsi' },
    list: { ...r.list, table: { ...table, columns: table?.columns ?? view.columns.map((field) => ({ field })) } },
    fields: r.fields.map((f) => ({
      ...(f.name === view.when || view.filters.includes(f.name) ? { filterable: true } : {}),
      ...view.fields?.[f.name],
      ...f
    }))
  }
}

export function withSystemDefaults(manifest: Manifest): Manifest {
  return { ...manifest, resources: manifest.resources.map((r) => (LOGS[r.name] ? withLogView(r, LOGS[r.name]) : r)) }
}
