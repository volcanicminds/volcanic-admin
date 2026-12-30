import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { defaultWidgets } from '@/ui/widgets/defaults'
import { FieldCell, FieldValue, isEmptyValue } from '@/ui/widgets/display'
import { fileItems, formatSize, isImage, typeLabel } from '@/ui/widgets/files'
import { pendingFiles } from '@/ui/widgets/upload/rest'

vi.mock('@refinedev/core', async (original) => ({
  ...(await original<object>()),
  useApiUrl: () => 'https://api.example.com',
  useDataProvider: () => () => undefined,
  useInvalidate: () => () => undefined,
  useResource: () => ({ identifier: 'vehicle' })
}))

const t = (key?: string) => key ?? ''
const pdf = { id: '1', url: '/media/x1', name: 'Libretto.pdf', type: 'application/pdf', size: 1536 }
const heic = { id: '2', url: '/media/foto%20uno.heic' }

describe('the value of a file field', () => {
  it('reads an address, an object or a list of either', () => {
    expect(fileItems(null)).toEqual([])
    expect(fileItems([null, {}, ''])).toEqual([])
    expect(fileItems('/media/a%20b.pdf?sig=1')).toMatchObject([{ id: '0', url: '/media/a%20b.pdf?sig=1', name: 'a b.pdf' }])
    expect(fileItems([pdf, heic]).map((it) => it.name)).toEqual(['Libretto.pdf', 'foto uno.heic'])
    expect(fileItems({ url: '/m/1', filename: 'a.txt', mimetype: 'text/plain' })).toMatchObject([{ name: 'a.txt', type: 'text/plain' }])
  })

  it('survives an address that is no valid escape sequence and never names a data address', () => {
    expect(fileItems('/media/100%.pdf')[0].name).toBe('100%.pdf')
    expect(fileItems('data:application/pdf;base64,AAAA')[0].name).toBe('')
  })

  it('says type and weight in words people know', () => {
    expect(typeLabel(pdf)).toBe('PDF')
    expect(typeLabel({ name: '', type: 'image/png' })).toBe('PNG')
    expect(typeLabel({ name: 'README' })).toBe('')
    expect([formatSize(12), formatSize(2000), formatSize(3e6)]).toEqual(['12 B', '2 kB', '3 MB'])
    expect([isImage(pdf), isImage({ name: 'a.heic' }), isImage({ name: 'a.pdf', type: 'image/png' })]).toEqual([false, true, true])
  })

  it('hands the files staged on create to the upload, single or many', () => {
    const file = new File(['a'], 'a.pdf')
    expect(pendingFiles({ url: 'blob:1', _file: file })).toEqual([file])
    expect(pendingFiles([{ url: 'blob:1', _file: file }, pdf])).toEqual([file])
    expect(pendingFiles(pdf)).toEqual([])
  })
})

describe('a file field on screen', () => {
  const field = { name: 'documents', type: 'file', label: 'Documents' }
  const show = (component: any, props: object) =>
    renderToStaticMarkup(
      createElement(MemoryRouter, { initialEntries: ['/'] }, createElement(component, { field, t, ...props }))
    )
  const links = (html: string) => [...html.matchAll(/<a href="([^"]*)" download="([^"]*)"/g)].map((m) => [m[1], m[2]])

  it('lists its files with name, type and a download link in the detail', () => {
    const html = show(FieldValue, { record: { documents: [pdf, heic] } })
    expect(links(html)).toEqual([
      ['https://api.example.com/media/x1', 'Libretto.pdf'],
      ['https://api.example.com/media/foto%20uno.heic', 'foto uno.heic']
    ])
    expect(html).toContain('PDF · 1.5 kB')
    expect(html).toContain('HEIC')
  })

  it('never turns an address into a script', () => {
    const html = show(FieldValue, { record: { documents: ['javascript:alert(1)'] } })
    expect(links(html)[0][0]).toBe('https://api.example.com/javascript:alert(1)')
  })

  it('is one name or a count in a cell, and empty without files', () => {
    expect(show(FieldCell, { record: { documents: [pdf] } })).toContain('>Libretto.pdf<')
    expect(show(FieldCell, { record: { documents: [pdf, heic] } })).toContain('>2<')
    expect(isEmptyValue({ documents: [] }, field as any)).toBe(true)
    expect(isEmptyValue({ documents: pdf }, field as any)).toBe(false)
  })

  it('uploads only where the field names a route for it', () => {
    const Widget = defaultWidgets['file-upload']
    const upload = { method: 'POST', path: '/vehicles/:id/documents' }
    const withRoute = { ...field, image: { multiple: true, endpoints: { upload } } }
    expect(show(Widget, { value: [pdf] })).not.toContain('type="file"')
    expect(show(Widget, { field: withRoute, value: [pdf], disabled: true })).not.toMatch(/type="file"|action\.remove/)
    const html = show(Widget, { field: withRoute, value: [pdf] })
    expect(html).toContain('type="file"')
    expect(html).toContain('aria-label="action.remove Libretto.pdf"')
  })
})
