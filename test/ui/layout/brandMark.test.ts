import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { BrandMark } from '@/ui/layout/BrandMark'

const render = (props: Parameters<typeof BrandMark>[0]) => renderToStaticMarkup(createElement(BrandMark, props))

describe('the mark of a console with no logo of its own', () => {
  it('the Volcanic Minds logo when the project gives no name', () => {
    expect(render({})).toMatch(/^<img src="[^"]*(volcanicminds-square|data:image\/svg)[^"]*" alt=""/)
  })

  it('the initial of the project that gives one, and no logo of another', () => {
    const html = render({ appName: 'acme' })
    expect(html).toContain('>A</div>')
    expect(html).not.toContain('<img')
  })

  it('is silent next to the name, and says it where the name is not written', () => {
    expect(render({ appName: 'acme' })).toContain('aria-hidden="true"')
    expect(render({ appName: 'acme', label: 'acme' })).toContain('role="img" aria-label="acme"')
    expect(render({ label: 'Volcanic Admin' })).toContain('alt="Volcanic Admin"')
  })
})
