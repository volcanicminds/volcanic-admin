import { describe, expect, it } from 'vitest'
import { systemDictionaries } from '@/engine/systemDictionaries'
import { mockControlManifest } from '@/mock/controlManifest'
import { manifestSchemaErrors } from '../helpers/schema'

describe('mockControlManifest', () => {
  it('validates against manifest.v2.schema.json', () => {
    expect(manifestSchemaErrors(mockControlManifest)).toEqual([])
  })

  // The framework ships these resources, so no project will write their labels: a missing one
  // reaches the screen as its key.
  it.each(Object.keys(systemDictionaries))('finds a label in %s for everything it names', (locale) => {
    const keys = new Set<string>()
    const collect = (value: unknown): void => {
      if (typeof value === 'string') {
        if (/^(res|field|enum|action|group|input)\./.test(value)) keys.add(value)
      } else if (value && typeof value === 'object') Object.values(value).forEach(collect)
    }
    // Not `actions`: a route outside the resources is drawn by no screen.
    const { groups, enums, resources } = mockControlManifest
    collect({ groups, enums, resources })
    for (const spec of resources) {
      for (const field of spec.fields) keys.add(field.label ?? `field.${spec.name}.${field.name}`)
      for (const cap of spec.capabilities) {
        for (const field of cap.input?.fields ?? []) keys.add(field.label ?? `field.${field.name}`)
      }
    }
    expect([...keys].filter((key) => !(key in systemDictionaries[locale]))).toEqual([])
  })

  it('describes the control plane', () => {
    expect(mockControlManifest.auth.plane).toBe('control')
  })
})
