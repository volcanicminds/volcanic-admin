/**
 * Volcanic auth provider: drives the login flow of the backend through an AuthClient.
 * The login action is one request of the flow:
 *   - { flow: 'start', method, ...input }            runs an identifier (`password`, `email-otp`, `oidc`)
 *   - { flow: 'step', method, action?, ...input }    answers the stage owed next
 * A request that ends in the session resolves with a redirect; one that ends in another stage
 * resolves with success:true, no redirect and `pending`, so the LoginView can render that stage.
 */
import type { AuthProvider } from '@refinedev/core'
import type { AuthMode } from './data.js'
import type { AuthClient, AuthData, FlowAnswer } from '../auth/client.js'
import { tokenStore } from '../auth/tokenStore.js'
import { refusalText } from '../auth/refusals.js'
import { takeReturn } from '../auth/returnCode.js'
import { translate } from '../i18n.js'
import { classifyBackendError } from './errors.js'

/** How long a provider's return may lag behind the step that follows it, in tries one second apart. */
const RETURN_TRIES = 5

export interface VolcanicAuthOptions {
  client: AuthClient
  authMode?: AuthMode
  /**
   * Called when a login answered with a token although this console believed it was in cookie
   * mode. Before a manifest the mode is a guess (T-10.12), and the server's own answer is the
   * evidence that settles it.
   */
  onBearerDetected?: () => void
}

/** Why a change of password was refused. The backend answers a wrong current password with a bare 403. */
function passwordRefusal(e: any): string {
  const status = e?.statusCode ?? e?.status
  if (status === 403 && !e?.code) return translate('account.password.error.current')
  return backendRefusal(e)
}

/** Why the backend refused, in words. */
function backendRefusal(e: any): string {
  const status = e?.statusCode ?? e?.status
  const known = classifyBackendError(status ?? 0, { code: e?.code, message: e?.message })
  return refusalText(translate, { code: e?.code, retryAt: e?.retryAt }, known.message ?? translate(known.messageKey))
}

export function createVolcanicAuthProvider({
  client,
  authMode = 'cookie',
  onBearerDetected
}: VolcanicAuthOptions): AuthProvider {
  // Leftovers of an earlier bearer configuration go, because a token in the page is exactly what
  // cookie mode exists to avoid (T-10.37).
  if (authMode === 'cookie') tokenStore.clear()

  /**
   * Keeps the session the server actually handed over.
   *
   * The decision is made on the ANSWER, not on the configured mode. A token in the body is only
   * ever sent by a bearer deployment: in cookie mode the backend answers `null` in its place, so
   * this cannot put a cookie session where a script can read it.
   *
   * Reading the configured mode instead is what broke a live control console (found by running
   * it, T-10.20): before a manifest the mode is a guess, `/system/manifest` needs the session it
   * does not have yet, and the guess is `cookie`. The login succeeded, the token it returned was
   * dropped on the floor, the next request went out anonymous, and the operator landed back on
   * the login screen with no error to read.
   */
  const storeAuth = (data: AuthData) => {
    if (!data?.token) {
      // A successful login that carries no token is a cookie deployment saying so. Anything left
      // in the store belongs to an earlier configuration and must not outlive this answer, or the
      // next boot would read it as evidence of a bearer deployment that no longer exists.
      tokenStore.clear()
      return
    }
    if (authMode !== 'bearer') onBearerDetected?.()
    tokenStore.set(data.token)
    if (data.refreshToken) tokenStore.setRefresh(data.refreshToken)
  }

  // A step that overtakes the provider's own arrival is refused with IDP_RETURN_PENDING, and made
  // again: here and not in the screen, so a wait that ends well never shows as a failure.
  const step = async (method: string, input: Record<string, unknown>, action?: 'enrol'): Promise<FlowAnswer> => {
    for (let attempt = 1; ; attempt++) {
      try {
        return await client.flowStep(method, input, action)
      } catch (e: any) {
        if (e?.code !== 'IDP_RETURN_PENDING' || attempt === RETURN_TRIES) throw e
        await new Promise((resolve) => setTimeout(resolve, 1000))
      }
    }
  }

  return {
    login: async (params: any) => {
      try {
        const { flow, method, action, redirectTo = '/', ...input } = params ?? {}
        const answer: FlowAnswer =
          flow === 'step' ? await step(method, input, action) : await client.flowStart(method, input)
        if (answer.pending) return { success: true, pending: answer.pending }
        storeAuth(answer.session)
        return { success: true, redirectTo }
      } catch (e: any) {
        // The backend answers every pre-verification failure with one code
        // (`AUTH_INVALID_CREDENTIALS`), on purpose: distinct messages told anyone who asked
        // whether an address had an account here. The code is carried through because a login
        // screen acts on it: `PASSWORD_TO_BE_CHANGED`, which arrives only after the password
        // verified, offers the reset; a code that ends the flow goes back to the first step; and
        // `remaining` and `retryAt` say how many attempts are left and when a send may be asked.
        return {
          success: false,
          error: {
            name: 'LoginError',
            message: e?.message ?? translate('error.generic'),
            statusCode: e?.statusCode ?? e?.status,
            code: e?.code,
            remaining: e?.remaining,
            retryAt: e?.retryAt
          }
        }
      }
    },

    logout: async () => {
      await client.logout()
      tokenStore.clear()
      // A provider's return this page never used, because a session was already open, is over too.
      takeReturn()
      return { success: true, redirectTo: '/login' }
    },

    check: async () => {
      if (authMode === 'bearer') {
        return tokenStore.get()
          ? { authenticated: true }
          : { authenticated: false, redirectTo: '/login', logout: true }
      }
      // COOKIE mode: verify via /users/me.
      try {
        await client.me()
        return { authenticated: true }
      } catch {
        return { authenticated: false, redirectTo: '/login', logout: true }
      }
    },

    getIdentity: async () => {
      try {
        return await client.me()
      } catch {
        return null
      }
    },

    getPermissions: async () => {
      try {
        const me = await client.me()
        return me?.roles ?? []
      } catch {
        return []
      }
    },

    updatePassword: async (params: any) => {
      try {
        const me = await client.me()
        const session = await client.changePassword(
          me?.email,
          params.oldPassword,
          params.password,
          params.confirmPassword ?? params.password
        )
        // The change ends the values held until now. No values in the answer means there is nothing
        // to keep (cookie mode, or a session that ended with the change), and nothing to clear.
        if (session?.token) tokenStore.set(session.token)
        if (session?.refreshToken) tokenStore.setRefresh(session.refreshToken)
        return { success: true }
      } catch (e: any) {
        // Refine shows the two as the title and the text of a notification, so both are worded here.
        return {
          success: false,
          error: {
            name: translate('account.password.error.title'),
            message: passwordRefusal(e),
            statusCode: e?.statusCode ?? e?.status,
            code: e?.code,
            retryAt: e?.retryAt
          }
        }
      }
    },

    forgotPassword: async (params: any) => {
      try {
        await client.forgotPassword(params.email)
        return { success: true }
      } catch (e: any) {
        return {
          success: false,
          error: { name: translate('forgot.failed'), message: backendRefusal(e) }
        }
      }
    },

    onError: async (error) => {
      // Reached after the data provider's own renewal attempt failed (T-10.39): a 401 here is
      // a session that is really over.
      if (error?.statusCode === 401 || error?.status === 401) {
        return { logout: true, redirectTo: '/login', error }
      }
      return {}
    }
  }
}
