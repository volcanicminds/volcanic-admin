import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { I18nProvider } from '@/engine'
import { GalleryReorder } from '@/ui/widgets/upload/GalleryReorder'

vi.mock('@refinedev/core', async (original) => ({
  ...(await original<object>()),
  useApiUrl: () => '',
  useDataProvider: () => () => undefined,
  useInvalidate: () => () => undefined,
  useResource: () => ({ identifier: 'vehicle' })
}))

describe('the images of a gallery', () => {
  it('names the text and the remove button of each image, one apart from the other', () => {
    const props = {
      field: { name: 'gallery', label: 'Gallery' },
      value: ['a', 'b'].map((id, position) => ({ id, url: `/${id}.png`, position })),
      onChange: () => undefined,
      t: (key: string) => key
    }
    const gallery = createElement(GalleryReorder as never, props as never)
    const page = createElement(MemoryRouter, null, gallery)
    const language = { dictionaries: { en: {} }, defaultLocale: 'en', locales: ['en'], children: page }
    const html = renderToStaticMarkup(createElement(I18nProvider, language))
    const names = [...html.matchAll(/<(?:button|input)[^>]*aria-label="([^"]*)"/g)].map((match) => match[1])
    expect(names).toEqual(['upload.alt 1', 'action.remove 1', 'upload.alt 2', 'action.remove 2'])
  })
})
