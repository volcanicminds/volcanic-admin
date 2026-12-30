/** The little of a browser the sign-in reads: two storages and an address that can be rewritten. */
import { vi } from 'vitest'

function memoryStorage(): Storage {
  const values = new Map<string, string>()
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => void values.set(key, String(value)),
    removeItem: (key) => void values.delete(key),
    clear: () => values.clear(),
    key: (i) => [...values.keys()][i] ?? null,
    get length() {
      return values.size
    }
  }
}

/** Puts a page at `address` in the globals; `address()` is what the address bar shows afterwards. */
export function openPage(address = 'https://console.test/') {
  let current = new URL(address)
  const replaceState = vi.fn((_state: unknown, _title: string, url: string) => {
    current = new URL(url, current)
  })
  vi.stubGlobal('localStorage', memoryStorage())
  vi.stubGlobal('sessionStorage', memoryStorage())
  vi.stubGlobal('window', {
    get location() {
      return current
    },
    history: { state: { idx: 0 }, replaceState }
  })
  return { address: () => current.pathname + current.search + current.hash, replaceState }
}

/** A fetch that answers from a list, one entry per request, and keeps what was asked. */
export function fakeFetch(...answers: Array<[status: number, body?: unknown]>) {
  const calls: Array<{ path: string; body: any; headers: Record<string, string> }> = []
  vi.stubGlobal('fetch', async (url: string, init: RequestInit = {}) => {
    const answer = answers[calls.length]
    calls.push({
      path: new URL(url).pathname,
      body: init.body === undefined ? undefined : JSON.parse(String(init.body)),
      headers: init.headers as Record<string, string>
    })
    if (!answer) throw new Error(`No answer prepared for request ${calls.length} (${url})`)
    return new Response(JSON.stringify(answer[1] ?? {}), {
      status: answer[0],
      headers: { 'content-type': 'application/json' }
    })
  })
  return calls
}
