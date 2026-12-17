const VIDEO_ID = /^[\w-]{11}$/

export const isVideoId = (value: unknown): value is string =>
  typeof value === 'string' && VIDEO_ID.test(value)

export function parseVideoId(input: string | undefined): string | null {
  if (!input || !URL.canParse(input)) return null
  const url = new URL(input)
  const parts = url.pathname.split('/').filter(Boolean)

  let id: string | null | undefined
  if (url.hostname === 'youtu.be') {
    id = parts[0]
  } else if (url.hostname === 'youtube.com' || url.hostname.endsWith('.youtube.com')) {
    if (parts[0] === 'watch') id = url.searchParams.get('v')
    else if (['shorts', 'live', 'embed'].includes(parts[0] ?? '')) id = parts[1]
  }
  return isVideoId(id) ? id : null
}

export function watchUrl(id: string, position = 0): string {
  const seconds = Math.floor(position)
  return `https://www.youtube.com/watch?v=${id}${seconds > 0 ? `&t=${seconds}s` : ''}`
}

export function withPosition(url: string, position: number): string {
  const result = new URL(url)
  const seconds = Math.floor(position)
  if (result.pathname === '/watch' && seconds > 0) result.searchParams.set('t', `${seconds}s`)
  return result.href
}

export const thumbnailUrl = (id: string) => `https://i.ytimg.com/vi/${id}/mqdefault.jpg`

export type Metadata = { title: string; channel: string; channelUrl: string }

export async function fetchMetadata(id: string, fallbackTitle = id): Promise<Metadata> {
  const endpoint = `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(watchUrl(id))}`
  try {
    const response = await fetch(endpoint, { signal: AbortSignal.timeout(8000) })
    if (!response.ok) throw new Error(`oEmbed ${response.status}`)
    const data = await response.json()
    return { title: data.title, channel: data.author_name, channelUrl: data.author_url }
  } catch {
    // oEmbed refuses private and embed-disabled videos; they should still be saveable.
    return { title: fallbackTitle, channel: '', channelUrl: '' }
  }
}
