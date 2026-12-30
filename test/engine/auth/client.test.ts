import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createVolcanicAuthClient } from '@/engine/auth/client'
import { tokenStore } from '@/engine/auth/tokenStore'
import { fakeFetch, openPage } from '../../helpers/browser'

beforeEach(() => void openPage())
afterEach(() => void vi.unstubAllGlobals())

const client = (authMode: 'bearer' | 'cookie' = 'bearer', plane: 'tenant' | 'control' = 'tenant') =>
  createVolcanicAuthClient({ apiUrl: 'https://api.test', authMode, plane })

describe('createVolcanicAuthClient', () => {
  it('sends the code of the return with the flow the tab holds', async () => {
    tokenStore.setFlow('vf1.flow')
    const calls = fakeFetch([200, { token: 'access', refreshToken: 'refresh' }])
    const answer = await client().flowStep('oidc', { returnCode: 'the-code' })
    expect(answer.session?.token).toBe('access')
    expect(calls[0]).toMatchObject({
      path: '/auth/flow/step',
      body: { method: 'oidc', returnCode: 'the-code', flow: 'vf1.flow' }
    })
    expect(tokenStore.getFlow()).toBeUndefined()
  })

  it('hands over what a refusal says besides its code', async () => {
    fakeFetch([401, { code: 'FLOW_CODE_INVALID', remaining: 4, message: 'no' }])
    await expect(client().flowStep('oidc', { returnCode: 'wrong' })).rejects.toMatchObject({
      status: 401,
      code: 'FLOW_CODE_INVALID',
      remaining: 4
    })
  })

  it('confirms two factors with the code alone', async () => {
    const calls = fakeFetch([200, { ok: true }])
    await client('cookie').enableMfa('123456')
    expect(calls[0]).toMatchObject({ path: '/auth/mfa/enable', body: { token: '123456' } })
    expect(Object.keys(calls[0].body)).toEqual(['token'])
  })

  it('keeps the refresh credential a renewal hands over in place of the spent one', async () => {
    tokenStore.set('old-access')
    tokenStore.setRefresh('old-refresh')
    fakeFetch([200, { token: 'new-access', refreshToken: 'new-refresh' }])
    expect(await client().renew?.()).toBe(true)
    expect([tokenStore.get(), tokenStore.getRefresh()]).toEqual(['new-access', 'new-refresh'])
  })

  it('keeps the refresh credential it has when the renewal hands over none', async () => {
    tokenStore.set('old-access')
    tokenStore.setRefresh('old-refresh')
    fakeFetch([200, { token: 'new-access' }])
    await client().renew?.()
    expect(tokenStore.getRefresh()).toBe('old-refresh')
  })

  it('asks for a confirmation mail on the tenant plane, and has no such route on the control one', async () => {
    const calls = fakeFetch([200, { ok: true }])
    await client().resendConfirmation('ada@acme.test')
    expect(calls[0]).toMatchObject({ path: '/auth/resend-confirmation', body: { email: 'ada@acme.test' } })
    await expect(client('bearer', 'control').resendConfirmation('ada@acme.test')).rejects.toMatchObject({
      code: 'ENDPOINT_NOT_AVAILABLE'
    })
    expect(calls).toHaveLength(1)
  })
})
