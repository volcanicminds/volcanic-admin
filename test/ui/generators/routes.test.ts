import type { ReactElement } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { interpretManifest } from '@/engine/interpreter'
import { resourceRouteElements } from '@/ui/generators/routes'
import { cap, manifest, resource } from '../../helpers/manifest'

const now = { id: '1', override: undefined as unknown }
vi.mock('react-router', async (original) => ({ ...(await original<object>()), useParams: () => ({ id: now.id }) }))
vi.mock('@/engine', async (original) => ({
  ...(await original<object>()),
  useT: () => (key: string) => key,
  useRegistry: () => ({ resolve: () => now.override })
}))

// React keeps one page mounted, with its state, for two records whose element has the same key.
describe('the page of a record', () => {
  const thing = resource({ name: 'thing', fields: [{ name: 'name', type: 'string' }], capabilities: [cap('read'), cap('update')] })
  const routes = resourceRouteElements(interpretManifest(manifest({ resources: [thing] }))) as ReactElement<{ path: string; element: ReactElement }>[]
  const drawn = (slot: string): ReactElement => {
    const { element } = routes.find((route) => route.props.path.endsWith(`/${slot}/:id`))!.props
    return (element.type as (props: unknown) => ReactElement)(element.props)
  }
  afterEach(() => {
    now.override = undefined
  })

  it.each([
    ['show', 'the generated page', undefined],
    ['show', 'a custom page', () => null],
    ['edit', 'the generated page', undefined],
    ['edit', 'a custom page', () => null]
  ])('%s, %s: is another one for another record', (slot, _, override) => {
    now.override = override
    const keys = ['1', '2'].map((id) => {
      now.id = id
      const page = drawn(slot)
      if (override) expect(page.type).toBe(override)
      return page.key
    })
    expect(keys).toEqual(['1', '2'])
  })
})
