import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { interpretManifest } from '@/engine/interpreter'
import { ListCards } from '@/ui/generators/ListCards'
import { ListTable } from '@/ui/generators/ListTable'
import { manifest, resource } from '../../helpers/manifest'

vi.mock('@refinedev/core', async (original) => ({ ...(await original<object>()), useApiUrl: () => '' }))
vi.mock('@/ui/actions/ActionButtons', () => ({ RowActions: () => null }))

// An icon says nothing to a screen reader: every button of a row carries the name of what it does.
describe('the buttons of a record in a list', () => {
  const [model] = interpretManifest(
    manifest({ resources: [resource({ name: 'thing', fields: [{ name: 'name', type: 'string' }] })] })
  ).resources
  const nothing = () => undefined
  const props = {
    model,
    records: [{ id: '1', name: 'A' }],
    isLoading: false,
    t: (key?: string) => key ?? '',
    canEdit: true,
    canDelete: true,
    canShow: true,
    onShow: nothing,
    onEdit: nothing,
    onDelete: nothing,
    sorters: [],
    onToggleSort: nothing
  }

  it.each([
    ['cards', ListCards],
    ['table', ListTable]
  ])('%s', (_, List) => {
    const html = renderToStaticMarkup(createElement(List as never, props as never))
    const icons = (html.match(/<button[^>]*>(?=<svg)/g) ?? []) as string[]
    expect(icons.length).toBeGreaterThanOrEqual(2)
    expect(icons.filter((button) => !button.includes('aria-label='))).toEqual([])
    expect(html).toContain('aria-label="action.edit"')
    expect(html).toContain('aria-label="action.delete"')
  })

  it.each([
    ['cards', ListCards],
    ['table', ListTable]
  ])('%s: a record answers a click only where it has a screen to open', (_, List) => {
    const html = (onOpen?: () => void) => renderToStaticMarkup(createElement(List as never, { ...props, onOpen } as never))
    expect(html(nothing)).toContain('cursor-pointer')
    expect(html()).not.toContain('cursor-pointer')
  })
})
