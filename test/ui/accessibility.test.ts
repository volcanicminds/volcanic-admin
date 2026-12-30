import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { interpretManifest } from '@/engine/interpreter'
import { CardTitle } from '@/ui/components/ui/card'
import { Checkbox } from '@/ui/components/ui/checkbox'
import { Switch } from '@/ui/components/ui/switch'
import { ListTable } from '@/ui/generators/ListTable'
import { manifest, resource } from '../helpers/manifest'

const [model] = interpretManifest(
  manifest({
    resources: [
      resource({
        name: 'thing',
        fields: [
          { name: 'name', type: 'string' },
          { name: 'extra', type: 'string' }
        ]
      })
    ]
  })
).resources
const nothing = () => undefined

function table(sorters: unknown[]) {
  const props = {
    model,
    records: [],
    isLoading: false,
    t: (key?: string) => key ?? '',
    onShow: nothing,
    onEdit: nothing,
    onDelete: nothing,
    sorters,
    onToggleSort: nothing
  }
  return renderToStaticMarkup(createElement(ListTable as never, props as never))
}

describe('the controls drawn smaller than 24 px have a target of 24 (WCAG 2.5.8)', () => {
  it('a checkbox of 16, inside its border of 1', () => {
    const html = renderToStaticMarkup(createElement(Checkbox))
    expect(html).toMatch(/class="[^"]*\brelative h-4 w-4 [^"]*after:absolute after:-inset-\[5px\]/)
  })

  it('a switch of 20, inside its border of 2', () => {
    const html = renderToStaticMarkup(createElement(Switch))
    expect(html).toMatch(/class="[^"]*\brelative inline-flex h-5 w-9 [^"]*after:absolute after:-inset-x-0.5 after:-inset-y-1/)
  })

  it('a header that sorts', () => {
    expect(table([])).toMatch(/<th[^>]*><button type="button" class="[^"]*\bmin-h-6\b/)
  })
})

describe('what a screen reader reads', () => {
  it('a card title is a heading, the first of the page where the card is the page', () => {
    expect(renderToStaticMarkup(createElement(CardTitle, null, 'A'))).toMatch(/^<h2 [^>]*>A<\/h2>$/)
    expect(renderToStaticMarkup(createElement(CardTitle, { as: 'h1' }, 'A'))).toMatch(/^<h1 [^>]*>A<\/h1>$/)
  })

  it('the column a list is sorted by says so, and only that one', () => {
    expect(table([])).not.toContain('aria-sort')
    expect(table([{ field: 'name', order: 'asc' }]).match(/aria-sort="\w+"/g)).toEqual(['aria-sort="ascending"'])
    expect(table([{ field: 'name', order: 'desc' }]).match(/aria-sort="\w+"/g)).toEqual(['aria-sort="descending"'])
  })
})
