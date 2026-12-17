import type { LocalState, Playback, Video } from './types'
import type { Metadata } from './youtube'

const WATCHED_RATIO = 0.95

export const cleanTags = (tags: string[]) => [
  ...new Set(tags.map((tag) => tag.trim()).filter(Boolean)),
]

export function inheritTags(state: LocalState, channelUrl: string): string[] {
  return channelUrl ? (state.channelTags[channelUrl] ?? []) : []
}

export function addVideo(
  state: LocalState,
  id: string,
  metadata: Metadata,
  tag?: string,
  now = Date.now(),
): LocalState {
  const existing = state.videos[id]
  if (existing) {
    return tag ? setTags(state, id, [...existing.tags, tag]) : state
  }
  const video: Video = {
    id,
    ...metadata,
    tags: inheritTags(state, metadata.channelUrl),
    addedAt: now,
    position: 0,
    duration: 0,
    watched: false,
  }
  const added = {
    ...state,
    videos: { ...state.videos, [id]: video },
    order: [...state.order, id],
  }
  return tag ? setTags(added, id, [tag, ...video.tags]) : added
}

export function setTags(state: LocalState, id: string, tags: string[]): LocalState {
  const video = state.videos[id]
  if (!video) return state
  const next = cleanTags(tags)
  return {
    ...state,
    videos: { ...state.videos, [id]: { ...video, tags: next } },
    channelTags: video.channelUrl
      ? { ...state.channelTags, [video.channelUrl]: next }
      : state.channelTags,
  }
}

export function removeVideo(state: LocalState, id: string): LocalState {
  const { [id]: _removed, ...videos } = state.videos
  return { ...state, videos, order: state.order.filter((other) => other !== id) }
}

export function reorder(order: string[], id: string, overId: string): string[] {
  const from = order.indexOf(id)
  const to = order.indexOf(overId)
  if (from < 0 || to < 0) return order
  const result = order.toSpliced(from, 1)
  result.splice(to, 0, id)
  return result
}

export function nextVideo(order: string[], id: string): string | null {
  const index = order.indexOf(id)
  return index < 0 ? null : (order[index + 1] ?? null)
}

export function nextForPlayback(order: string[], playback: Playback): string | null {
  return order.includes(playback.id) ? nextVideo(order, playback.id) : (playback.next ?? null)
}

// Call with the order as it was before the removal.
export function playbackAfterRemoval(order: string[], playback: Playback, id: string): Playback {
  return playback.id === id || playback.next === id
    ? { ...playback, next: nextVideo(order, id) }
    : playback
}

export function setProgress(
  state: LocalState,
  id: string,
  position: number,
  duration: number,
): LocalState {
  const video = state.videos[id]
  if (!video || !(duration > 0)) return state
  const watched = video.watched || position / duration >= WATCHED_RATIO
  return { ...state, videos: { ...state.videos, [id]: { ...video, position, duration, watched } } }
}

export const resumePosition = (video: Video) => (video.watched ? 0 : video.position)

export function allTags(videos: Record<string, Video>): string[] {
  const tags = new Set(Object.values(videos).flatMap((video) => video.tags))
  return [...tags].sort((a, b) => a.localeCompare(b))
}
