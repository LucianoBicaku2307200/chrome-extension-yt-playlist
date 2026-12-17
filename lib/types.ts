export type Video = {
  id: string
  title: string
  channel: string
  channelUrl: string
  tags: string[]
  addedAt: number
  position: number
  duration: number
  watched: boolean
}

export type ClickModifier = 'alt' | 'shift' | 'alt+shift'

export type LocalState = {
  videos: Record<string, Video>
  order: string[]
  channelTags: Record<string, string[]>
  tagVolumes: Record<string, number>
  settings: { clickModifier: ClickModifier }
}

// `next` is set only when the playing video was removed from the list, so autoplay can carry on from where it was.
export type Playback = { id: string; next?: string | null }

export type ClosedTab = { url: string; windowId: number; index: number }

export type SessionState = {
  playerTabId: number | null
  playback: Record<string, Playback>
  tabVolumes: Record<string, number>
  lastClosedTabs: ClosedTab[]
}

export const LOCAL_DEFAULTS: LocalState = {
  videos: {},
  order: [],
  channelTags: {},
  tagVolumes: {},
  settings: { clickModifier: 'alt' },
}

export const SESSION_DEFAULTS: SessionState = {
  playerTabId: null,
  playback: {},
  tabVolumes: {},
  lastClosedTabs: [],
}
