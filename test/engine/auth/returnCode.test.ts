import { afterEach, describe, expect, it, vi } from 'vitest'
import { captureReturn, safePath, splitReturnCode, takeReturn, withoutForeignTarget } from '@/engine/auth/returnCode'
import { tokenStore } from '@/engine/auth/tokenStore'
import { openPage } from '../../helpers/browser'

const CODE = 'aB3_-'.repeat(8) + 'xyz'

afterEach(() => {
  takeReturn()
  vi.unstubAllGlobals()
})

describe('splitReturnCode', () => {
  it.each([
    ['alone', `#returnCode=${CODE}`, ''],
    ['after other parameters', `#tab=1&returnCode=${CODE}`, '#tab=1'],
    ['on a route kept in the fragment', `#/login?returnCode=${CODE}`, '#/login'],
    ['on a route with its own query', `#/login?a=1&returnCode=${CODE}`, '#/login?a=1']
  ])('takes the code %s and leaves the rest', (_case, hash, rest) => {
    expect(splitReturnCode(hash)).toEqual({ code: CODE, hash: rest })
  })

  it.each(['', '#', '#section', '#noreturnCode=abc', '#returnCode=', '#returnCode=a&b=1', '#returnCode=<x>'])(
    'leaves %j alone',
    (hash) => {
      expect(splitReturnCode(hash)).toEqual({ hash })
    }
  )
})

describe('safePath', () => {
  it('takes a path of this console', () => {
    expect(safePath('/orders?status=open#top')).toBe('/orders?status=open#top')
  })

  it.each([
    undefined,
    null,
    '',
    'orders',
    'https://evil.test/',
    '//evil.test/',
    '/\\evil.test/',
    '\\\\evil.test/',
    '/\t/evil.test/',
    '/\n/evil.test/',
    '/orders\u007f'
  ])('refuses %j', (value) => {
    expect(safePath(value)).toBeUndefined()
  })
})

describe('withoutForeignTarget', () => {
  it.each(['', '?x=1', '?to=%2Forders%3Fstatus%3Dopen'])('leaves %j alone', (search) => {
    expect(withoutForeignTarget(search)).toBeUndefined()
  })

  it.each(['//evil.test', 'https://evil.test/', '/\\evil.test', 'javascript:alert(1)'])('takes %j out', (to) => {
    expect(withoutForeignTarget(`?x=1&to=${encodeURIComponent(to)}`)).toBe('x=1')
  })
})

describe('captureReturn', () => {
  it('holds the code once and leaves none in the address', () => {
    const page = openPage(`https://console.test/login?x=1#returnCode=${CODE}`)
    tokenStore.setResume('oidc')
    captureReturn()
    expect(page.address()).toBe('/login?x=1')
    expect(takeReturn()).toEqual({ method: 'oidc', returnCode: CODE })
    expect(takeReturn()).toBeUndefined()
  })

  it('writes the address of the page the person was going to, below the basename', () => {
    const page = openPage(`https://console.test/admin/?returnTo=%2Forders%3Fopen%3D1#returnCode=${CODE}`)
    tokenStore.setResume('oidc')
    captureReturn('/admin/')
    expect(page.address()).toBe('/admin/orders?open=1')
    expect(takeReturn()?.returnCode).toBe(CODE)
  })

  it('never writes the address of another host', () => {
    const page = openPage(`https://console.test/?returnTo=%2F%2Fevil.test%2F#returnCode=${CODE}`)
    tokenStore.setResume('oidc')
    captureReturn()
    expect(page.address()).toBe('/')
  })

  it('goes on without a code after a failed return, because the step says why', () => {
    openPage('https://console.test/?returnTo=%2Forders')
    tokenStore.setResume('oidc')
    captureReturn()
    expect(takeReturn()).toEqual({ method: 'oidc' })
  })

  it('does not use a code this tab never asked for, and still takes it out of the address', () => {
    const page = openPage(`https://console.test/?returnTo=%2Forders#returnCode=${CODE}`)
    captureReturn()
    expect(page.address()).toBe('/')
    expect(takeReturn()).toBeUndefined()
  })

  it('leaves any other visit alone', () => {
    const page = openPage('https://console.test/orders?returnTo=%2Fx#section')
    captureReturn()
    expect(page.replaceState).not.toHaveBeenCalled()
    expect(takeReturn()).toBeUndefined()
  })

  it('keeps what it read when called again', () => {
    openPage(`https://console.test/#returnCode=${CODE}`)
    tokenStore.setResume('oidc')
    captureReturn()
    captureReturn()
    expect(takeReturn()).toEqual({ method: 'oidc', returnCode: CODE })
  })

  it('reads the marker once: a reload is a visit like any other', () => {
    openPage(`https://console.test/#returnCode=${CODE}`)
    tokenStore.setResume('oidc')
    captureReturn()
    takeReturn()
    captureReturn()
    expect(takeReturn()).toBeUndefined()
  })
})
