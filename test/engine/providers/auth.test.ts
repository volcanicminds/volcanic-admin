import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createVolcanicAuthProvider } from '@/engine/providers/auth'
import { captureReturn, takeReturn } from '@/engine/auth/returnCode'
import { tokenStore } from '@/engine/auth/tokenStore'
import { translate } from '@/engine/i18n'
import type { AuthClient } from '@/engine/auth/client'
import { openPage } from '../../helpers/browser'

beforeEach(() => {
  openPage()
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

const refusal = (code: string | undefined, more: Record<string, unknown> = {}) =>
  Object.assign(new Error('raw message'), { status: 401, code, ...more })

const provider = (client: Partial<AuthClient>, authMode: 'bearer' | 'cookie' = 'bearer') =>
  createVolcanicAuthProvider({ client: client as AuthClient, authMode })

const step = { flow: 'step', method: 'oidc', returnCode: 'the-code' }

describe('login with a provider return', () => {
  it('waits for a return that is still on its way', async () => {
    const flowStep = vi
      .fn()
      .mockRejectedValueOnce(refusal('IDP_RETURN_PENDING'))
      .mockRejectedValueOnce(refusal('IDP_RETURN_PENDING'))
      .mockResolvedValue({ session: { token: 'access', refreshToken: 'refresh' } })
    const login = provider({ flowStep }).login(step)
    await vi.runAllTimersAsync()
    expect(await login).toMatchObject({ success: true })
    expect(flowStep).toHaveBeenCalledTimes(3)
    expect(flowStep).toHaveBeenLastCalledWith('oidc', { returnCode: 'the-code' }, undefined)
    expect([tokenStore.get(), tokenStore.getRefresh()]).toEqual(['access', 'refresh'])
  })

  it('stops after five tries and says the return has not arrived', async () => {
    const flowStep = vi.fn().mockRejectedValue(refusal('IDP_RETURN_PENDING'))
    const login = provider({ flowStep }).login(step)
    await vi.runAllTimersAsync()
    expect(await login).toMatchObject({ success: false, error: { code: 'IDP_RETURN_PENDING' } })
    expect(flowStep).toHaveBeenCalledTimes(5)
  })

  it('makes no second try after any other refusal, which would spend an attempt', async () => {
    const flowStep = vi.fn().mockRejectedValue(refusal('FLOW_CODE_INVALID', { remaining: 4 }))
    const answer = await provider({ flowStep }).login(step)
    expect(answer).toMatchObject({ success: false, error: { code: 'FLOW_CODE_INVALID', remaining: 4 } })
    expect(flowStep).toHaveBeenCalledTimes(1)
  })
})

describe('updatePassword', () => {
  const change = { oldPassword: 'old', password: 'new' }
  const me = async () => ({ email: 'ada@acme.test' })

  it('keeps the person signed in with the values the change answers', async () => {
    tokenStore.set('old-access')
    tokenStore.setRefresh('old-refresh')
    const changePassword = vi.fn().mockResolvedValue({ ok: true, token: 'new-access', refreshToken: 'new-refresh' })
    expect(await provider({ me, changePassword }).updatePassword?.(change)).toEqual({ success: true })
    expect(changePassword).toHaveBeenCalledWith('ada@acme.test', 'old', 'new', 'new')
    expect([tokenStore.get(), tokenStore.getRefresh()]).toEqual(['new-access', 'new-refresh'])
  })

  it('holds no value in cookie mode, where the answer has none', async () => {
    const changePassword = vi.fn().mockResolvedValue({ ok: true, token: null, refreshToken: null })
    expect(await provider({ me, changePassword }, 'cookie').updatePassword?.(change)).toEqual({ success: true })
    expect([tokenStore.get(), tokenStore.getRefresh()]).toEqual([undefined, undefined])
  })

  it('names the wrong field when the current password is the one refused', async () => {
    const changePassword = vi.fn().mockRejectedValue(refusal(undefined, { status: 403 }))
    const answer = await provider({ me, changePassword }).updatePassword?.(change)
    expect(answer?.error?.message).toBe(translate('account.password.error.current'))
  })

  it('never shows the raw message of a known refusal', async () => {
    const changePassword = vi.fn().mockRejectedValue(refusal('AUTH_TOO_MANY_ATTEMPTS', { status: 429 }))
    const answer = await provider({ me, changePassword }).updatePassword?.(change)
    expect(answer?.error?.message).toBe(translate('error.tooManyRequests'))
  })
})

describe('logout', () => {
  it('drops a provider return nobody used, so the next login does not send it', async () => {
    openPage('https://console.test/#returnCode=the-code')
    tokenStore.setResume('oidc')
    captureReturn()
    await provider({ logout: async () => undefined }).logout({})
    expect(takeReturn()).toBeUndefined()
  })
})
