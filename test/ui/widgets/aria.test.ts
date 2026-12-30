import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { useForm } from 'react-hook-form'
import { describe, expect, it } from 'vitest'
import type { ResolvedField } from '@/engine'
import { createOverrideRegistry, RegistryProvider } from '@/engine/registry'
import { FieldInput } from '@/ui/widgets/inputs'
import { fieldAria, groupAria } from '@/ui/widgets/aria'

describe('fieldAria', () => {
  it('names the texts that are drawn, and only those', () => {
    expect(fieldAria('f', {})).toEqual({ id: 'f' })
    expect(fieldAria('f', { help: true })).toEqual({ id: 'f', 'aria-describedby': 'f-help' })
    expect(fieldAria('f', { help: true, error: true })).toEqual({
      id: 'f',
      'aria-invalid': true,
      'aria-describedby': 'f-help f-error'
    })
  })
})

describe('groupAria', () => {
  it('makes one named group of several controls, and nothing without a label', () => {
    expect(groupAria({ id: 'f' })).toMatchObject({ role: 'group', id: 'f', 'aria-labelledby': 'f-label' })
    expect(groupAria()).toEqual({})
  })
})

// The label of a form points at `id`: a widget that forgets to put it on its control is a field
// without a name for a screen reader, and nothing on the screen shows it.
describe('every built-in widget puts the id of its label on its control', () => {
  const html = (field: ResolvedField) => {
    const Form = () => {
      const { control } = useForm()
      return createElement(FieldInput, { id: 'the-id', field, control: control as never, t: (key?: string) => key ?? '' })
    }
    const registry = createOverrideRegistry()
    return renderToStaticMarkup(createElement(RegistryProvider, { registry, children: createElement(Form) }))
  }
  const options = [{ value: 'a', label: 'A' }]

  it.each<ResolvedField>([
    { name: 'string', type: 'string' },
    { name: 'text', type: 'text' },
    { name: 'number', type: 'number' },
    { name: 'integer', type: 'integer' },
    { name: 'boolean', type: 'boolean' },
    { name: 'date', type: 'date' },
    { name: 'datetime', type: 'datetime' },
    { name: 'json', type: 'json' },
    { name: 'enum', type: 'enum', options },
    { name: 'multi', type: 'enum', multiple: true, options },
    { name: 'combobox', type: 'string', form: { widget: 'combobox', suggestions: ['a'] } },
    { name: 'tags', type: 'enum', multiple: true, options, form: { widget: 'tags' } }
  ])('$name', (field) => {
    const drawn = html({ ...field, help: 'help.text' })
    expect(drawn.match(/ id="the-id"/g)).toHaveLength(1)
    expect(drawn).toContain('aria-describedby="the-id-help"')
    expect(drawn).toContain('id="the-id-help"')
  })
})
