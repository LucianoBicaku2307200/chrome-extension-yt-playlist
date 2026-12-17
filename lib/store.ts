import { browser } from 'wxt/browser'
import {
  LOCAL_DEFAULTS,
  SESSION_DEFAULTS,
  type LocalState,
  type SessionState,
} from './types'

export const readLocal = () =>
  browser.storage.local.get(LOCAL_DEFAULTS) as unknown as Promise<LocalState>

export const readSession = () =>
  browser.storage.session.get(SESSION_DEFAULTS) as unknown as Promise<SessionState>

let queue: Promise<unknown> = Promise.resolve()

// Read-modify-write runs one at a time. Only the background worker may call the update functions.
function enqueue<T>(task: () => Promise<T>): Promise<T> {
  const result = queue.then(task)
  queue = result.catch(() => {})
  return result
}

export const updateLocal = (change: (state: LocalState) => LocalState) =>
  enqueue(async () => {
    const before = await readLocal()
    const after = change(before)
    if (after !== before) await browser.storage.local.set(after)
    return { before, after }
  })

export const updateSession = (change: (state: SessionState) => Partial<SessionState>) =>
  enqueue(async () => {
    await browser.storage.session.set(change(await readSession()))
  })
