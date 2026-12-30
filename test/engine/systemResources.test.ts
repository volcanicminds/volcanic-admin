import { describe, expect, it } from 'vitest'
import { interpretManifest, mergeManifest } from '@/engine'
import { withSystemDefaults } from '@/engine/systemResources'
import type { FieldSpec, ManifestOverrides } from '@/engine'
import { cap, manifest, resource } from '../helpers/manifest'

const fields: FieldSpec[] = [
  { name: 'id', type: 'string' },
  { name: 'createdAt', type: 'datetime' },
  { name: 'actor', type: 'string' },
  { name: 'status', type: 'enum', enum: [{ value: 'update', label: 'enum.status.update' }] },
  { name: 'entityName', type: 'string' },
  { name: 'entityId', type: 'string' },
  { name: 'contents', type: 'json' },
  { name: 'userId', type: 'string' }
]
const log = resource({ name: 'changeLog', capabilities: [cap('list')], fields })

const modelOf = (r = log, overrides?: ManifestOverrides) =>
  interpretManifest(mergeManifest(withSystemDefaults(manifest({ resources: [r] })), overrides)).resource('changeLog')!

describe('the logs of the backend', () => {
  it('open newest first, with who and when before the ids and the changes in the table', () => {
    const model = modelOf()
    expect(model.columns.map((c) => c.field.name)).toEqual(['createdAt', 'actor', 'status', 'entityName', 'entityId', 'contents'])
    expect(model.spec.defaultSort).toEqual([{ field: 'createdAt', order: 'desc' }])
    expect(model.fields.filter((f) => f.filterable).map((f) => f.name)).toEqual(['createdAt', 'status'])
    expect(model.fields.find((f) => f.name === 'contents')?.display).toBe('changes')
  })

  it('leave the last word to the project', () => {
    const model = modelOf(log, {
      resources: { changeLog: { defaultSort: [{ field: 'entityName', order: 'asc' }], list: { table: { columns: [{ field: 'actor' }] } } } }
    } as ManifestOverrides)
    expect(model.columns.map((c) => c.field.name)).toEqual(['actor'])
    expect(model.spec.defaultSort).toEqual([{ field: 'entityName', order: 'asc' }])
  })

  it("do not touch a project's own resource of the same name", () => {
    const own = resource({ name: 'changeLog', capabilities: [cap('list')], fields: [{ name: 'note', type: 'string' }] })
    expect(withSystemDefaults(manifest({ resources: [own] })).resources[0]).toBe(own)
  })
})
