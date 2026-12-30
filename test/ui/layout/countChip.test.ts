import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { I18nProvider } from '@/engine/i18n'
import { CountChip } from '@/ui/layout/CountChip'

const query = { answer: undefined as { total?: number } | undefined, asked: [] as Record<string, unknown>[] }
vi.mock('@refinedev/core', async (original) => ({
  ...(await original<object>()),
  useList: (props: Record<string, unknown>) => {
    query.asked.push(props)
    return { data: query.answer, refetch: vi.fn() }
  }
}))

const render = () =>
  renderToStaticMarkup(
    createElement(I18nProvider, {
      dictionaries: { it: { 'nav.count': '{count} in totale' } },
      defaultLocale: 'it',
      locales: ['it'],
      children: createElement(CountChip, { resource: 'thing', open: false })
    })
  )

describe('the total beside a resource of the sidebar', () => {
  beforeEach(() => {
    query.answer = undefined
    query.asked = []
  })

  it('reads one record of the whole list, and announces no failure', () => {
    render()
    expect(query.asked).toEqual([
      { resource: 'thing', pagination: { current: 1, pageSize: 1, mode: 'server' }, errorNotification: false }
    ])
  })

  it('shows the total in the format of the language, in words for a screen reader', () => {
    query.answer = { total: 12345 }
    expect(render()).toContain('<span aria-hidden="true">12.345</span><span class="sr-only">12345 in totale</span>')
  })

  it('shows zero, and nothing until the total is known', () => {
    expect(render()).toBe('')
    query.answer = { total: 0 }
    expect(render()).toContain('>0</span>')
  })
})
