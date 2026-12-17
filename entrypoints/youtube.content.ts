import { send, type TabMessage, type TabStatus } from '@/lib/messages'
import type { ClickModifier } from '@/lib/types'
import { parseVideoId } from '@/lib/youtube'

const PROGRESS_INTERVAL_MS = 5000

const mainVideo = () =>
  document.querySelector<HTMLVideoElement>('#movie_player video, #shorts-player video')

function isAd(video: HTMLVideoElement) {
  return video.closest('.html5-video-player')?.classList.contains('ad-showing') ?? false
}

function isLive(video: HTMLVideoElement) {
  return (
    !Number.isFinite(video.duration) ||
    !!video.closest('.html5-video-player')?.querySelector('.ytp-time-display.ytp-live')
  )
}

function matchesModifier(event: MouseEvent, modifier: ClickModifier) {
  return (
    event.altKey === modifier.includes('alt') &&
    event.shiftKey === modifier.includes('shift') &&
    !event.ctrlKey &&
    !event.metaKey
  )
}

function videoIdAt(event: MouseEvent) {
  // Hover previews are drawn over the thumbnail, so look through every element under the cursor.
  for (const element of document.elementsFromPoint(event.clientX, event.clientY)) {
    const id = parseVideoId(element.closest('a')?.href)
    if (id) return id
  }
  return null
}

function showToast(text: string) {
  document.getElementById('yt-playlist-toast')?.remove()
  const toast = document.createElement('div')
  toast.id = 'yt-playlist-toast'
  toast.setAttribute('role', 'status')
  toast.textContent = text
  toast.style.cssText =
    'position:fixed;left:24px;bottom:24px;z-index:2147483647;max-width:360px;padding:12px 16px;' +
    'border-radius:8px;background:#1d2b28;color:#f1f6f4;font:500 14px/1.4 system-ui,sans-serif;' +
    'box-shadow:0 4px 16px rgb(0 0 0 / .3);pointer-events:none'
  document.documentElement.append(toast)
  setTimeout(() => toast.remove(), 3000)
}

export default defineContentScript({
  matches: ['*://*.youtube.com/*'],
  runAt: 'document_start',
  main(ctx) {
    let pageId = parseVideoId(location.href)
    let clickModifier: ClickModifier = 'alt'
    let targetVolume: number | null = null
    let originalVolume: number | null = null
    let contentDuration = 0
    let lastProgressAt = Date.now()

    const report = (promise: Promise<unknown>) =>
      promise.catch((error) => {
        if (ctx.isValid) console.warn('[YT Playlist]', error)
      })

    function applyVolume(video = mainVideo()) {
      if (targetVolume === null || !video) return
      if (Math.abs(video.volume - targetVolume) > 0.005) video.volume = targetVolume
    }

    function setTarget(volume: number | null) {
      const video = mainVideo()
      if (volume !== null && targetVolume === null) originalVolume = video?.volume ?? null
      if (volume === null && targetVolume !== null && video && originalVolume !== null) {
        targetVolume = null
        video.volume = originalVolume
      }
      targetVolume = volume
      applyVolume(video)
    }

    // The address changes before the player does, so check which video the page has really loaded.
    function isPageVideoLoaded() {
      if (parseVideoId(location.href) !== pageId) return false
      if (location.pathname !== '/watch') return true
      const loadedId = document.querySelector('ytd-watch-flexy')?.getAttribute('video-id')
      return !loadedId || loadedId === pageId
    }

    function trackable(target: EventTarget | null): HTMLVideoElement | null {
      const video = mainVideo()
      if (!pageId || !video || target !== video) return null
      return isAd(video) || isLive(video) || !isPageVideoLoaded() ? null : video
    }

    function sendProgress(video: HTMLVideoElement) {
      if (!pageId || video.currentTime < 3) return
      lastProgressAt = Date.now()
      report(send('progress', { id: pageId, position: video.currentTime, duration: video.duration }))
    }

    async function loadPageState() {
      const id = pageId
      const state = await send('page', { id })
      if (id !== pageId) return
      clickModifier = state.clickModifier
      setTarget(state.volume)
    }

    report(loadPageState())

    ctx.addEventListener(window, 'wxt:locationchange', ({ newUrl }) => {
      const id = parseVideoId(newUrl.href)
      if (id === pageId) return
      pageId = id
      contentDuration = 0
      lastProgressAt = Date.now()
      report(loadPageState())
    })

    const capture = { capture: true }

    ctx.addEventListener(
      document,
      'timeupdate',
      (event) => {
        const video = trackable(event.target)
        if (!video) return
        contentDuration = video.duration
        if (Date.now() - lastProgressAt >= PROGRESS_INTERVAL_MS) sendProgress(video)
      },
      capture,
    )
    ctx.addEventListener(
      document,
      'pause',
      (event) => {
        const video = trackable(event.target)
        if (video) sendProgress(video)
      },
      capture,
    )
    ctx.addEventListener(
      document,
      'ended',
      (event) => {
        const video = trackable(event.target)
        // An ad can end just after the ad marker is gone; its length will not match the video's.
        if (!video || !pageId || Math.abs(video.duration - contentDuration) > 2) return
        report(send('ended', { id: pageId, duration: video.duration }))
      },
      capture,
    )
    ctx.addEventListener(window, 'pagehide', () => {
      const video = trackable(mainVideo())
      if (video && !video.ended) sendProgress(video)
    })

    for (const type of ['volumechange', 'loadedmetadata', 'play'] as const) {
      ctx.addEventListener(
        document,
        type,
        (event) => {
          if (event.target === mainVideo()) applyVolume()
        },
        capture,
      )
    }

    ctx.addEventListener(
      window,
      'click',
      (event) => {
        if (event.button !== 0 || !matchesModifier(event, clickModifier)) return
        const id = videoIdAt(event)
        if (!id) return
        event.preventDefault()
        event.stopImmediatePropagation()
        report(send('save', { id }))
      },
      capture,
    )

    const onMessage = (
      message: TabMessage,
      _sender: unknown,
      sendResponse: (response: unknown) => void,
    ) => {
      switch (message.type) {
        case 'toast':
          showToast(message.text)
          break
        case 'volume':
          setTarget(message.volume)
          break
        case 'modifier':
          clickModifier = message.clickModifier
          break
        case 'status': {
          const video = mainVideo()
          const status: TabStatus = {
            id: pageId,
            position: video && trackable(video) ? video.currentTime : 0,
            volume: video?.volume ?? 1,
          }
          sendResponse(status)
          return
        }
      }
      sendResponse(true)
    }
    browser.runtime.onMessage.addListener(onMessage)
    ctx.onInvalidated(() => browser.runtime?.onMessage?.removeListener(onMessage))
  },
})
