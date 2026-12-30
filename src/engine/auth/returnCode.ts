/**
 * The return from an external provider (docs/AUTH_FLOW_V5.md §5.3-5.5 of the backend).
 *
 * The backend sends the browser back with a one-time `returnCode` at the end of the fragment and,
 * when the console asked for one, a `returnTo` path in the query. The code proves to the next step
 * that this browser is the one that came back, so it must not stay where a history, a bookmark or a
 * copied link would keep it: it is read once, before the router reads the address, and the address
 * is written again without it.
 */
import { tokenStore } from './tokenStore.js'

/** What the console needs to go on with the sign-in the provider was asked for. */
export interface ExternalReturn {
  /** The method whose provider the browser was sent to. */
  method: string
  /** Absent when the return failed: the step is made anyway, because its answer says why. */
  returnCode?: string
}

const RETURN_CODE = 'returnCode'
const RETURN_TO = 'returnTo'

/** A path the sign-in may end on: this console's own, never another host. */
export function safePath(value: string | null | undefined): string | undefined {
  if (!value || !value.startsWith('/') || value.startsWith('//') || value.includes('\\')) return undefined
  // A browser drops tabs and newlines before it reads an address: `/<tab>/host` would be `//host`.
  return [...value].some((c) => c < ' ' || c === '\u007f') ? undefined : value
}

/**
 * The query of the login page without a `to` that leads out of this console, or undefined when there
 * is nothing to take out. Refine follows `to` as it is after a sign-in: the router refuses another
 * host, and the person would stay on the login page with the session open.
 */
export function withoutForeignTarget(search: string): string | undefined {
  const query = new URLSearchParams(search)
  if (!query.has('to') || safePath(query.get('to'))) return undefined
  query.delete('to')
  return query.toString()
}

/**
 * Takes the code out of a fragment. The backend appends it to whatever fragment the plane's
 * `returnUrl` has: alone (`#returnCode=x`), after other parameters (`#tab=1&returnCode=x`), or as
 * the query of a route kept in the fragment (`#/login?returnCode=x`). It is always the last one.
 */
export function splitReturnCode(hash: string): { code?: string; hash: string } {
  const at = hash.lastIndexOf(`${RETURN_CODE}=`)
  if (at < 1 || !'#?&'.includes(hash[at - 1])) return { hash }
  const code = hash.slice(at + RETURN_CODE.length + 1)
  if (!/^[A-Za-z0-9_-]+$/.test(code)) return { hash }
  // The separator goes with it: a fragment that held nothing else is gone.
  return { code, hash: hash.slice(0, at - 1) }
}

let held: ExternalReturn | undefined

/**
 * Reads the return out of the address, once, and writes the address of the page the person was
 * going to (`returnTo`, below the console's `basename`), so that whatever follows the sign-in finds
 * the right one. Called before the router is drawn, because its first redirect would drop the
 * fragment. Harmless when called again: the address holds nothing by then, and what was read is
 * kept.
 */
export function captureReturn(basename = ''): void {
  if (typeof window === 'undefined') return
  const { pathname, search, hash } = window.location
  const { code, hash: rest } = splitReturnCode(hash)
  const method = tokenStore.getResume()
  if (!code && !method) return

  const query = new URLSearchParams(search)
  const returnTo = safePath(query.get(RETURN_TO))
  query.delete(RETURN_TO)
  const left = query.toString()
  const address =
    method && returnTo
      ? `${basename.replace(/\/+$/, '')}${returnTo}`
      : `${pathname}${left ? `?${left}` : ''}${rest}`
  window.history.replaceState(window.history.state, '', address)

  // A code this tab never asked for is somebody else's: cleaned from the address, and not used.
  tokenStore.setResume(undefined)
  if (method) held = { method, ...(code ? { returnCode: code } : {}) }
}

/** The return this page was loaded with, handed over once. */
export function takeReturn(): ExternalReturn | undefined {
  const taken = held
  held = undefined
  return taken
}
