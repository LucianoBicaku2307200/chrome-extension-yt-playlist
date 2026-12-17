import { cleanTags } from './playlist'
import type { LocalState, Video } from './types'
import { clampVolume } from './volume'
import { isVideoId } from './youtube'

export type Backup = Pick<LocalState, 'videos' | 'order' | 'channelTags' | 'tagVolumes'> & {
  version: 1
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const isStringArray = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === 'string')

const isAmount = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0

function parseVideo(id: string, value: unknown): Video {
  if (
    !isVideoId(id) ||
    !isRecord(value) ||
    typeof value.title !== 'string' ||
    typeof value.channel !== 'string' ||
    typeof value.channelUrl !== 'string' ||
    !isStringArray(value.tags) ||
    !isAmount(value.addedAt) ||
    !isAmount(value.position) ||
    !isAmount(value.duration) ||
    typeof value.watched !== 'boolean'
  ) {
    throw new Error(`Invalid video entry: ${id}`)
  }
  const { title, channel, channelUrl, tags, addedAt, position, duration, watched } = value
  return { id, title, channel, channelUrl, tags: cleanTags(tags), addedAt, position, duration, watched }
}

export function createBackup({ videos, order, channelTags, tagVolumes }: LocalState): Backup {
  return { version: 1, videos, order, channelTags, tagVolumes }
}

export function parseBackup(text: string): Backup {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    throw new Error('Not a JSON file')
  }
  if (
    !isRecord(data) ||
    data.version !== 1 ||
    !isRecord(data.videos) ||
    !isStringArray(data.order) ||
    !isRecord(data.channelTags) ||
    !isRecord(data.tagVolumes)
  ) {
    throw new Error('Not a playlist backup')
  }

  const videos = Object.fromEntries(
    Object.entries(data.videos).map(([id, value]) => [id, parseVideo(id, value)]),
  )
  const channelTags = Object.fromEntries(
    Object.entries(data.channelTags).map(([url, tags]) => {
      if (!isStringArray(tags)) throw new Error('Invalid channel tags')
      return [url, cleanTags(tags)]
    }),
  )
  const tagVolumes = Object.fromEntries(
    Object.entries(data.tagVolumes).map(([tag, volume]) => {
      if (!isAmount(volume)) throw new Error('Invalid tag volume')
      return [tag, clampVolume(volume)]
    }),
  )
  const order = [...new Set([...data.order, ...Object.keys(videos)])].filter((id) =>
    Object.hasOwn(videos, id),
  )
  return { version: 1, videos, order, channelTags, tagVolumes }
}

export function mergeBackup(state: LocalState, backup: Backup): LocalState {
  return {
    ...state,
    videos: { ...backup.videos, ...state.videos },
    order: [...new Set([...state.order, ...backup.order])],
    channelTags: { ...backup.channelTags, ...state.channelTags },
    tagVolumes: { ...backup.tagVolumes, ...state.tagVolumes },
  }
}
