import { browser, type Browser } from 'wxt/browser'
import { parseVideoId } from './youtube'

export type VideoTab = Browser.tabs.Tab & { id: number; url: string; videoId: string }

export async function findVideoTabs(): Promise<VideoTab[]> {
  const tabs = await browser.tabs.query({ url: '*://*.youtube.com/*' })
  return tabs.flatMap((tab) => {
    const videoId = parseVideoId(tab.url)
    return videoId && tab.id !== undefined && tab.url && !tab.incognito
      ? [{ ...tab, id: tab.id, url: tab.url, videoId }]
      : []
  })
}

export const tabTitle = (tab: Browser.tabs.Tab) =>
  (tab.title ?? '').replace(/^\(\d+\)\s*/, '').replace(/\s+- YouTube( Music)?$/, '')
