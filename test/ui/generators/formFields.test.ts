import { describe, expect, it } from 'vitest'
import { interpretManifest } from '@/engine/interpreter'
import type { FieldSpec, ResolvedField, ResourceSpec } from '@/engine'
import { formPayload, formSectionsFor, isSettable, versionCondition } from '@/ui/generators/formFields'
import { buildCloneSeed } from '@/ui/generators/cloneSeed'
import { importBody } from '@/ui/generators/ListIO'
import { toRules } from '@/ui/widgets/inputs'
import { mockControlManifest } from '@/mock/controlManifest'
import { manifest, resource } from '../../helpers/manifest'

const FIELDS: FieldSpec[] = [
  { name: 'id', type: 'string', readOnly: true },
  { name: 'name', type: 'string', required: true },
  { name: 'slug', type: 'string', required: true, form: { visibleOn: 'create' } },
  { name: 'secret', type: 'string', writeOnly: true, form: { visibleOn: 'create' } },
  { name: 'status', type: 'enum', form: { visibleOn: 'edit' } },
  { name: 'due', type: 'date' },
  { name: 'version', type: 'number', readOnly: true }
]

const modelOf = (fields = FIELDS, extra: Partial<ResourceSpec> = {}) =>
  interpretManifest(manifest({ resources: [resource({ name: 'thing', fields, ...extra })] })).resources[0]

const drawn = (action: 'create' | 'edit', model = modelOf()) =>
  formSectionsFor([{ group: 'default', fields: model.fields }], action).flatMap((s) => s.fields)

const names = (fields: ResolvedField[]) => fields.map((f) => f.name)

describe('the fields of a form, by the write that takes them', () => {
  it('asks on create only for what a create takes', () => {
    expect(names(drawn('create'))).toEqual(['name', 'slug', 'secret', 'due'])
  })

  it('shows on edit what only a create takes, without letting it be changed', () => {
    const fields = drawn('edit')
    expect(names(fields)).toEqual(['id', 'name', 'slug', 'status', 'due', 'version'])
    expect(fields.filter((f) => !f.readOnly).map((f) => f.name)).toEqual(['name', 'status', 'due'])
  })

  it('draws no section that this mode leaves empty', () => {
    const model = modelOf()
    const sections = [
      { group: 'identity', fields: [model.field('slug')!] },
      { group: 'progress', fields: [model.field('status')!] }
    ]
    expect(formSectionsFor(sections, 'create').map((s) => s.group)).toEqual(['identity'])
  })

  it('lets a view hide a field that the write would take', () => {
    const model = modelOf()
    const hidden = { ...model.field('name')!, form: { visibleOn: 'create' as const } }
    expect(formSectionsFor([{ group: 'g', fields: [hidden] }], 'edit')).toEqual([])
  })

  it('checks nothing on a field nobody can correct', () => {
    const slug = drawn('edit').find((f) => f.name === 'slug')!
    expect(toRules(slug)).toEqual({})
    expect(toRules(drawn('create').find((f) => f.name === 'slug')!)).toHaveProperty('required')
  })
})

describe('formPayload', () => {
  const values = { id: '1', name: 'A', slug: 'a', secret: 's', status: 'on', due: '', version: 3 }

  it('sends the fields of its own mode and no other', () => {
    expect(formPayload(drawn('create'), values, 'create')).toEqual({ name: 'A', slug: 'a', secret: 's', due: null })
    expect(formPayload(drawn('edit'), values, 'edit')).toEqual({ name: 'A', status: 'on', due: null })
  })

  it('leaves a blank object to the default of the server on create, and clears it on edit', () => {
    const fields: ResolvedField[] = [{ name: 'attributes', type: 'json' }]
    expect(formPayload(fields, { attributes: '' }, 'create')).toEqual({})
    expect(formPayload(fields, { attributes: '' }, 'edit')).toEqual({ attributes: null })
    expect(formPayload(fields, { attributes: { a: ['b'] } }, 'create')).toEqual({ attributes: { a: ['b'] } })
  })

  it.each(['', null])('leaves out a field nobody can read back when it is left blank (%j)', (blank) => {
    const fields: ResolvedField[] = [
      { name: 'password', type: 'password', writeOnly: true },
      { name: 'note', type: 'string' }
    ]
    expect(formPayload(fields, { password: blank, note: blank }, 'edit')).toEqual({ note: blank })
    expect(formPayload(fields, { password: 'x', note: 'y' }, 'edit')).toEqual({ password: 'x', note: 'y' })
  })

  it('leaves the files with their own endpoints out, and sends the alt text of a single image', () => {
    const endpoints = { upload: { method: 'POST' as const, path: '/things/:id/photo' } }
    const fields: ResolvedField[] = [
      { name: 'photo', type: 'image', image: { multiple: false, altField: 'photoAlt', endpoints } },
      { name: 'gallery', type: 'image', image: { multiple: true, altField: 'alt', endpoints } }
    ]
    expect(formPayload(fields, { photo: 'x', photoAlt: '', gallery: ['y'], alt: 'z' }, 'edit')).toEqual({ photoAlt: null })
  })
})

describe('versionCondition', () => {
  const { fields } = modelOf()

  it('sends back the version the record had', () => {
    expect(versionCondition(fields, { version: 0 })).toEqual({ version: 0 })
    expect(versionCondition(fields, { version: 7 })).toEqual({ version: 7 })
  })

  it.each([undefined, {}, { version: null }, { version: '7' }, { version: 1.5 }])('sends none for %j', (record) => {
    expect(versionCondition(fields, record)).toEqual({})
  })

  it('leaves a version of another kind to the form', () => {
    expect(versionCondition([{ name: 'version', type: 'number' }], { version: 7 })).toEqual({})
    expect(versionCondition([{ name: 'version', type: 'string', readOnly: true }], { version: 7 })).toEqual({})
    expect(versionCondition([], { version: 7 })).toEqual({})
  })
})

describe('the other two ways to fill a record', () => {
  it('clones what a create takes', () => {
    const model = modelOf(FIELDS, { cloneReset: { due: null } })
    const record = { id: '1', name: 'A', slug: 'a', status: 'on', due: '2026-01-01', version: 3 }
    expect(buildCloneSeed({ ...model, formSections: [{ group: 'g', fields: model.fields }] }, record)).toEqual({
      name: 'A',
      slug: 'a',
      due: null
    })
  })

  it('reads from a row of the sheet the cells of the write it makes', () => {
    const { fields } = modelOf()
    const row = { id: '1', name: 'A', slug: 'a', status: 'on', due: '', version: 3, unknown: 'x' }
    expect(importBody(fields, row, 'edit')).toEqual({ name: 'A', status: 'on' })
    expect(importBody(fields, row, 'create')).toEqual({ name: 'A', slug: 'a' })
  })
})

describe('the platform own resources', () => {
  const tenant = interpretManifest(mockControlManifest).resources.find((r) => r.spec.name === 'tenant')!

  it('never sends on edit what places the data of a workspace', () => {
    const settable = tenant.fields.filter((f) => isSettable(f, 'edit')).map((f) => f.name)
    expect(settable).toEqual(['name', 'config'])
  })
})
