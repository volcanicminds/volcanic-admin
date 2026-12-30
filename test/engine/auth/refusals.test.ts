import { describe, expect, it } from 'vitest'
import { refusalText } from '@/engine/auth/refusals'

/** Shows the key and the variables, so a test reads which text was chosen and not its words. */
const t = (key?: string, vars?: Record<string, string | number>) =>
  vars ? `${key}(${Object.values(vars).join(',')})` : String(key)

const NOW = Date.parse('2026-12-28T10:00:00.000Z')
const inSeconds = (s: number) => new Date(NOW + s * 1000).toISOString()

describe('refusalText', () => {
  it('words a known code, whatever message the backend sent', () => {
    expect(refusalText(t, { code: 'IDP_RETURN_PENDING', message: 'raw' }, 'fallback')).toBe('login.error.returnPending')
  })

  it('says how many attempts are left', () => {
    expect(refusalText(t, { code: 'FLOW_CODE_INVALID', remaining: 3 }, 'fallback')).toBe(
      'login.error.codeInvalid login.error.remaining(3)'
    )
  })

  it.each([
    [0, 'wait.seconds(1)'],
    [-30, 'wait.seconds(1)'],
    [45, 'wait.seconds(45)'],
    [121, 'wait.minutes(3)'],
    [7200, 'wait.hours(2)']
  ])('says how long the wait is, %i seconds ahead', (seconds, wait) => {
    const failure = { code: 'AUTH_TOO_MANY_ATTEMPTS', retryAt: inSeconds(seconds) }
    expect(refusalText(t, failure, 'fallback', NOW)).toBe(`login.error.tooManyAttemptsUntil(${wait})`)
  })

  it('falls back to the text without a time when the time cannot be read', () => {
    const failure = { code: 'FLOW_SEND_LIMIT', retryAt: 'soon' }
    expect(refusalText(t, failure, 'fallback', NOW)).toBe('login.error.sendLimit')
  })

  it('uses the message of a code it does not know, then the fallback', () => {
    expect(refusalText(t, { code: 'NEW_CODE', message: 'From the server' }, 'fallback')).toBe('From the server')
    expect(refusalText(t, { code: 'NEW_CODE' }, 'fallback')).toBe('fallback')
    expect(refusalText(t, undefined, 'fallback')).toBe('fallback')
  })

  it('never reads a code as a property every object has', () => {
    expect(refusalText(t, { code: 'constructor' }, 'fallback')).toBe('fallback')
  })
})
