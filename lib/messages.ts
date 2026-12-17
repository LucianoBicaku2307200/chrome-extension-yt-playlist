import { browser } from 'wxt/browser'
import type { Backup } from './backup'
import type { ClickModifier } from './types'

export type MixerRow = {
  tabId: number
  title: string
  volume: number
  muted: boolean
  audible: boolean
  source: 'tab' | 'tag' | 'youtube'
  tag?: string
}

export type TabStatus = { id: string | null; position: number; volume: number }
export type PageState = { volume: number | null; clickModifier: ClickModifier }
export type FetchResult = { added: number; existing: number; closed: number }

type BackgroundProtocol = {
  page: { request: { id: string | null }; response: PageState }
  save: { request: { id: string }; response: void }
  progress: { request: { id: string; position: number; duration: number }; response: void }
  ended: { request: { id: string; duration: number }; response: void }
  setTags: { request: { id: string; tags: string[] }; response: void }
  remove: { request: { id: string }; response: void }
  reorder: { request: { id: string; overId: string }; response: void }
  play: { request: { id: string; newTab: boolean }; response: void }
  fetchTabs: { request: object; response: FetchResult }
  undoClose: { request: object; response: void }
  forgetClosed: { request: object; response: void }
  getMixer: { request: object; response: MixerRow[] }
  setTabVolume: { request: { tabId: number; volume: number | null }; response: void }
  setTagVolume: { request: { tag: string; volume: number | null }; response: void }
  setModifier: { request: { clickModifier: ClickModifier }; response: void }
  importBackup: { request: { backup: Backup }; response: void }
}

type MessageType = keyof BackgroundProtocol
type Request<T extends MessageType> = BackgroundProtocol[T]['request']
type Response<T extends MessageType> = BackgroundProtocol[T]['response']

export type Handlers = {
  [T in MessageType]: (request: Request<T>, tabId: number | undefined) => Promise<Response<T>>
}

type Reply = { ok: true; value: unknown } | { ok: false; error: string }

export async function send<T extends MessageType>(
  type: T,
  request: Request<T>,
): Promise<Response<T>> {
  const reply: Reply = await browser.runtime.sendMessage({ type, request })
  if (!reply.ok) throw new Error(reply.error)
  return reply.value as Response<T>
}

export function listen(handlers: Handlers) {
  browser.runtime.onMessage.addListener(
    (message: { type: MessageType; request: never }, sender, sendResponse: (r: Reply) => void) => {
      handlers[message.type](message.request, sender.tab?.id).then(
        (value) => sendResponse({ ok: true, value }),
        (error) => sendResponse({ ok: false, error: String(error?.message ?? error) }),
      )
      return true
    },
  )
}

export type TabMessage =
  | { type: 'toast'; text: string }
  | { type: 'volume'; volume: number | null }
  | { type: 'modifier'; clickModifier: ClickModifier }
  | { type: 'status' }

// Resolves to null when the tab has no content script (still loading, discarded, or not YouTube).
export async function sendToTab(tabId: number, message: TabMessage): Promise<unknown> {
  return browser.tabs.sendMessage(tabId, message).catch(() => null)
}
