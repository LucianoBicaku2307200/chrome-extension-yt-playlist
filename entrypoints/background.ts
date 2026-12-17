import type { Browser } from 'wxt/browser'
import { mergeBackup } from '@/lib/backup'
import { listen, sendToTab, type MixerRow, type TabStatus } from '@/lib/messages'
import {
  addVideo, allTags, nextForPlayback, playbackAfterRemoval, removeVideo, reorder,
  resumePosition, setProgress, setTags,
} from '@/lib/playlist'
import { readLocal, readSession, updateLocal, updateSession } from '@/lib/store'
import { findVideoTabs, tabTitle } from '@/lib/tabs'
import type { LocalState, SessionState, Video } from '@/lib/types'
import { resolveVolume } from '@/lib/volume'
import { fetchMetadata, parseVideoId, watchUrl, withPosition } from '@/lib/youtube'

const YOUTUBE_PAGES = [
  '*://*.youtube.com/watch*',
  '*://*.youtube.com/shorts/*',
  '*://*.youtube.com/live/*',
]
const MENUS: (Browser.contextMenus.CreateProperties & { id: string })[] = [
  { id: 'page', title: 'Save this video', contexts: ['page', 'video'], documentUrlPatterns: YOUTUBE_PAGES },
  { id: 'link', title: 'Save linked video', contexts: ['link'], targetUrlPatterns: [...YOUTUBE_PAGES, '*://youtu.be/*'] },
]

function volumeFor(id: string | null, tabId: number, local: LocalState, session: SessionState) {
  const primaryTag = id ? local.videos[id]?.tags[0] : undefined
  return resolveVolume(session.tabVolumes[tabId], primaryTag, local.tagVolumes)
}

async function pushVolumes() {
  const [tabs, local, session] = await Promise.all([findVideoTabs(), readLocal(), readSession()])
  await Promise.all(
    tabs.map((tab) =>
      sendToTab(tab.id, { type: 'volume', volume: volumeFor(tab.videoId, tab.id, local, session) }),
    ),
  )
}

async function notify(tabId: number | undefined, text: string) {
  if (tabId !== undefined && (await sendToTab(tabId, { type: 'toast', text }))) return
  await browser.action.setBadgeText({ text: '✓' })
  setTimeout(() => browser.action.setBadgeText({ text: '' }), 2500)
}

async function saveVideo(id: string, options: { tag?: string; fallbackTitle?: string } = {}) {
  const known = (await readLocal()).videos[id]
  const metadata = known ?? (await fetchMetadata(id, options.fallbackTitle))
  const { title, channel, channelUrl } = metadata
  const { before, after } = await updateLocal((state) =>
    addVideo(state, id, { title, channel, channelUrl }, options.tag),
  )
  return { added: !before.videos[id], video: after.videos[id] as Video }
}

async function saveAndNotify(id: string, tabId: number | undefined, tag?: string) {
  const { added, video } = await saveVideo(id, { tag })
  await pushVolumes()
  const tags = video.tags.length ? ` (${video.tags.join(', ')})` : ''
  await notify(tabId, `${added ? 'Saved' : 'Already saved'}: ${video.title}${tags}`)
}

let menuQueue: Promise<void> = Promise.resolve()

function rebuildMenus() {
  menuQueue = menuQueue
    .then(async () => {
      const tags = allTags((await readLocal()).videos)
      await browser.contextMenus.removeAll()
      for (const menu of MENUS) {
        browser.contextMenus.create(menu)
        if (!tags.length) continue
        const child = { ...menu, parentId: menu.id }
        browser.contextMenus.create({ ...child, id: `${menu.id}:save`, title: 'Save' })
        for (const tag of tags) {
          browser.contextMenus.create({
            ...child,
            id: `${menu.id}:tag:${tag}`,
            // Chrome reads & as a shortcut marker and %s as the selected text.
            title: `Save to ${tag.replaceAll('&', '&&').replaceAll('%s', '% s')}`,
          })
        }
      }
    })
    .catch(console.error)
}

async function play(id: string, newTab: boolean) {
  const video = (await readLocal()).videos[id]
  if (!video) return
  const url = watchUrl(id, resumePosition(video))

  if (newTab) {
    const tab = await browser.tabs.create({ url })
    await updateSession((state) => ({ playback: { ...state.playback, [tab.id!]: { id } } }))
    return
  }

  const { playerTabId } = await readSession()
  const existing =
    playerTabId === null ? null : await browser.tabs.get(playerTabId).catch(() => null)
  // The player tab is only reused while it is still on YouTube, so other pages are never replaced.
  const reusable = existing?.url && new URL(existing.url).hostname.endsWith('youtube.com')
  const tab = reusable
    ? await browser.tabs.update(playerTabId!, { url, active: true })
    : await browser.tabs.create({ url })
  if (!tab?.id) return
  if (reusable) await browser.windows.update(tab.windowId, { focused: true })
  const tabId = tab.id
  await updateSession((state) => ({
    playerTabId: tabId,
    playback: { ...state.playback, [tabId]: { id } },
  }))
}

async function playNext(tabId: number, endedId: string) {
  const [local, session] = await Promise.all([readLocal(), readSession()])
  const playback = session.playback[tabId]
  if (playback?.id !== endedId) return
  const nextId = nextForPlayback(local.order, playback)
  const video = nextId ? local.videos[nextId] : undefined
  if (!video) return
  await updateSession((state) => ({ playback: { ...state.playback, [tabId]: { id: video.id } } }))
  await browser.tabs.update(tabId, { url: watchUrl(video.id, resumePosition(video)) })
}

async function fetchTabs() {
  const tabs = await findVideoTabs()
  const results = await Promise.all(
    tabs.map(async (tab) => {
      const [status, saved] = await Promise.all([
        sendToTab(tab.id, { type: 'status' }) as Promise<TabStatus | null>,
        saveVideo(tab.videoId, { fallbackTitle: tabTitle(tab) || undefined }),
      ])
      const position = status?.id === tab.videoId ? status.position : 0
      return { tab, added: saved.added, position }
    }),
  )

  // Tabs may have started playing or been focused while titles were loading.
  const current = new Map((await findVideoTabs()).map((tab) => [tab.id, tab]))
  const closing = results.filter(({ tab }) => {
    const now = current.get(tab.id)
    return now && now.videoId === tab.videoId && !now.audible && !now.active && !now.pinned
  })
  if (closing.length) {
    await updateSession(() => ({
      lastClosedTabs: closing.map(({ tab, position }) => ({
        url: withPosition(tab.url, position),
        windowId: tab.windowId,
        index: tab.index,
      })),
    }))
    await browser.tabs.remove(closing.map(({ tab }) => tab.id))
  }
  await pushVolumes()
  const added = results.filter((result) => result.added).length
  return { added, existing: results.length - added, closed: closing.length }
}

async function undoClose() {
  const { lastClosedTabs } = await readSession()
  await updateSession(() => ({ lastClosedTabs: [] }))
  for (const { url, windowId, index } of lastClosedTabs.toSorted((a, b) => a.index - b.index)) {
    await browser.tabs
      .create({ url, windowId, index, active: false })
      .catch(() => browser.tabs.create({ url, active: false }))
  }
}

async function getMixer(): Promise<MixerRow[]> {
  const [tabs, local, session] = await Promise.all([findVideoTabs(), readLocal(), readSession()])
  return Promise.all(
    tabs.map(async (tab) => {
      const volume = volumeFor(tab.videoId, tab.id, local, session)
      const status = (await sendToTab(tab.id, { type: 'status' })) as TabStatus | null
      const source =
        session.tabVolumes[tab.id] !== undefined ? 'tab' : volume !== null ? 'tag' : 'youtube'
      return {
        tabId: tab.id,
        title: tabTitle(tab),
        volume: volume ?? status?.volume ?? 1,
        muted: tab.mutedInfo?.muted ?? false,
        audible: tab.audible ?? false,
        source,
        tag: local.videos[tab.videoId]?.tags[0],
      } satisfies MixerRow
    }),
  )
}

function without<T>(record: Record<string, T>, key: string | number): Record<string, T> {
  const { [key]: _removed, ...rest } = record
  return rest
}

export default defineBackground(() => {
  listen({
    page: async ({ id }, tabId) => {
      const [local, session] = await Promise.all([readLocal(), readSession()])
      return {
        volume: tabId === undefined ? null : volumeFor(id, tabId, local, session),
        clickModifier: local.settings.clickModifier,
      }
    },
    save: ({ id }, tabId) => saveAndNotify(id, tabId),
    progress: async ({ id, position, duration }) => {
      await updateLocal((state) => setProgress(state, id, position, duration))
    },
    ended: async ({ id, duration }, tabId) => {
      await updateLocal((state) => setProgress(state, id, duration, duration))
      if (tabId !== undefined) await playNext(tabId, id)
    },
    setTags: async ({ id, tags }) => {
      await updateLocal((state) => setTags(state, id, tags))
      await pushVolumes()
    },
    remove: async ({ id }) => {
      const { before } = await updateLocal((state) => removeVideo(state, id))
      await updateSession((state) => ({
        playback: Object.fromEntries(
          Object.entries(state.playback).map(([tabId, playback]) => [
            tabId,
            playbackAfterRemoval(before.order, playback, id),
          ]),
        ),
      }))
      await pushVolumes()
    },
    reorder: async ({ id, overId }) => {
      await updateLocal((state) => ({ ...state, order: reorder(state.order, id, overId) }))
    },
    play: ({ id, newTab }) => play(id, newTab),
    fetchTabs,
    undoClose,
    forgetClosed: () => updateSession(() => ({ lastClosedTabs: [] })),
    getMixer,
    setTabVolume: async ({ tabId, volume }) => {
      await updateSession((state) => ({
        tabVolumes:
          volume === null
            ? without(state.tabVolumes, tabId)
            : { ...state.tabVolumes, [tabId]: volume },
      }))
      await pushVolumes()
    },
    setTagVolume: async ({ tag, volume }) => {
      await updateLocal((state) => ({
        ...state,
        tagVolumes:
          volume === null ? without(state.tagVolumes, tag) : { ...state.tagVolumes, [tag]: volume },
      }))
      await pushVolumes()
    },
    setModifier: async ({ clickModifier }) => {
      await updateLocal((state) => ({ ...state, settings: { clickModifier } }))
      const tabs = await browser.tabs.query({ url: '*://*.youtube.com/*' })
      await Promise.all(tabs.map((tab) => sendToTab(tab.id!, { type: 'modifier', clickModifier })))
    },
    importBackup: async ({ backup }) => {
      await updateLocal((state) => mergeBackup(state, backup))
      await pushVolumes()
    },
  })

  browser.runtime.onInstalled.addListener(async () => {
    rebuildMenus()
    // Chrome only injects content scripts into pages loaded after install.
    const tabs = await browser.tabs.query({ url: '*://*.youtube.com/*' })
    for (const tab of tabs) {
      if (tab.discarded || tab.id === undefined) continue
      browser.scripting
        .executeScript({ target: { tabId: tab.id }, files: ['/content-scripts/youtube.js'] })
        .catch(() => {})
    }
  })
  browser.runtime.onStartup.addListener(rebuildMenus)
  browser.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(console.error)

  browser.storage.local.onChanged.addListener((changes) => {
    const videos = changes.videos as
      | { oldValue?: LocalState['videos']; newValue?: LocalState['videos'] }
      | undefined
    if (!videos) return
    const tagsOf = (value: LocalState['videos'] = {}) => JSON.stringify(allTags(value))
    if (tagsOf(videos.oldValue) !== tagsOf(videos.newValue)) rebuildMenus()
  })

  browser.contextMenus.onClicked.addListener((info, tab) => {
    const menuId = String(info.menuItemId)
    const isLink = menuId.startsWith('link')
    const id = parseVideoId(isLink ? info.linkUrl : (tab?.url ?? info.pageUrl))
    const tag = menuId.includes(':tag:') ? menuId.slice(menuId.indexOf(':tag:') + 5) : undefined
    if (id) saveAndNotify(id, tab?.id, tag).catch(console.error)
    else notify(tab?.id, 'No video found here').catch(console.error)
  })

  browser.commands.onCommand.addListener((command, tab) => {
    if (command !== 'save-video') return
    const id = parseVideoId(tab?.url)
    if (id) saveAndNotify(id, tab?.id).catch(console.error)
    else if (tab?.id !== undefined) sendToTab(tab.id, { type: 'toast', text: 'No video on this page' })
  })

  browser.tabs.onRemoved.addListener((tabId) => {
    updateSession((state) => ({
      playerTabId: state.playerTabId === tabId ? null : state.playerTabId,
      playback: without(state.playback, tabId),
      tabVolumes: without(state.tabVolumes, tabId),
    })).catch(console.error)
  })
})
