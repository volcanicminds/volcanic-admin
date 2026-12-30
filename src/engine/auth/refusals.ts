/**
 * The words for a refusal of the sign-in, shared by the login, the step-up dialog and the account
 * page: the backend sends codes, and the text is this console's.
 */
import { hasTranslation } from '../i18n.js'

export interface AuthFailure {
  message?: string
  code?: string
  /** Attempts left after a wrong code. */
  remaining?: number
  /** When the same request may be made again, as an ISO instant. */
  retryAt?: string
}

type Translate = (key?: string, vars?: Record<string, string | number>) => string

const REFUSAL_KEYS: Record<string, string> = {
  AUTH_INVALID_CREDENTIALS: 'error.invalidCredentials',
  AUTH_TOO_MANY_ATTEMPTS: 'error.tooManyRequests',
  PASSWORD_TO_BE_CHANGED: 'error.passwordExpired',
  STEP_UP_NOT_AVAILABLE: 'stepUp.error.notAvailable',
  TENANT_NOT_FOUND: 'login.error.unknownOrganization',
  FLOW_CODE_INVALID: 'login.error.codeInvalid',
  FLOW_CODE_EXPIRED: 'login.error.codeExpired',
  FLOW_SEND_LIMIT: 'login.error.sendLimit',
  FLOW_ATTEMPTS_EXHAUSTED: 'login.error.attemptsExhausted',
  FLOW_EXPIRED: 'login.error.flowExpired',
  FLOW_REQUIRED: 'login.error.flowExpired',
  FLOW_ENROLMENT_REFUSED: 'login.error.enrolmentRefused',
  FLOW_METHOD_NOT_ALLOWED: 'login.error.methodNotAllowed',
  IDP_DENIED: 'login.error.idpDenied',
  IDP_RETURN_PENDING: 'login.error.returnPending',
  IDP_RETURN_INVALID: 'login.error.idpFailed',
  IDP_UNAVAILABLE: 'login.error.idpFailed',
  IDP_UNKNOWN_PROVIDER: 'login.error.idpFailed',
  IDP_IDENTITY_NOT_LINKED: 'login.error.idpNotLinked',
  ACCOUNT_PENDING_APPROVAL: 'login.error.pendingApproval',
  MFA_SETUP_EXPIRED: 'account.mfa.error.expired'
}

/** The same refusals when the backend says how long the wait is. */
const WAIT_KEYS: Record<string, string> = {
  AUTH_TOO_MANY_ATTEMPTS: 'login.error.tooManyAttemptsUntil',
  FLOW_ATTEMPTS_EXHAUSTED: 'login.error.attemptsExhaustedUntil',
  FLOW_SEND_LIMIT: 'login.error.sendLimitUntil'
}

/** A wait in the largest unit that keeps it exact enough: seconds, minutes, hours. */
function waitText(t: Translate, retryAt: string, now: number): string | undefined {
  const ms = Date.parse(retryAt) - now
  if (Number.isNaN(ms)) return undefined
  const seconds = Math.max(1, Math.ceil(ms / 1000))
  if (seconds < 120) return t('wait.seconds', { count: seconds })
  if (seconds < 7200) return t('wait.minutes', { count: Math.ceil(seconds / 60) })
  return t('wait.hours', { count: Math.ceil(seconds / 3600) })
}

/**
 * What to tell the person. A code this console does not know is worded by the project's dictionary
 * (`error.<CODE>`), then by the backend's own message, then by `fallback`, a translated text.
 */
export function refusalText(
  t: Translate,
  failure: AuthFailure | undefined,
  fallback: string,
  now: number = Date.now()
): string {
  const code = failure?.code ?? ''
  if (failure?.retryAt && Object.hasOwn(WAIT_KEYS, code)) {
    const wait = waitText(t, failure.retryAt, now)
    if (wait) return t(WAIT_KEYS[code], { wait })
  }
  let text: string
  if (Object.hasOwn(REFUSAL_KEYS, code)) text = t(REFUSAL_KEYS[code])
  else if (code && hasTranslation(`error.${code}`)) text = t(`error.${code}`)
  else text = failure?.message || fallback
  return failure?.remaining ? `${text} ${t('login.error.remaining', { remaining: failure.remaining })}` : text
}
