import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { FieldHint } from '@/ui/components/FieldHint'

vi.mock('@/engine', async (original) => ({
  ...(await original<object>()),
  useT: () => (key: string, vars?: Record<string, string>) => (vars ? `${key}:${vars.field}` : key)
}))

describe('the hint of a field', () => {
  const html = renderToStaticMarkup(createElement(FieldHint, { hint: 'hint.text', label: 'Weight' }))

  it('is a button named after the field, that does not submit the form around it', () => {
    expect(html).toMatch(/^<button[^>]* type="button"|^<button type="button"/)
    expect(html).toContain('aria-label="field.hint:Weight"')
  })

  it('keeps the text away until it is asked for', () => {
    expect(html).not.toContain('hint.text')
  })
})
