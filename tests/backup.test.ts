import { expect, test } from 'vitest'
import { createBackup, mergeBackup, parseBackup } from '../lib/backup'
import { addVideo, setTags } from '../lib/playlist'
import { LOCAL_DEFAULTS } from '../lib/types'

const A = 'aaaaaaaaaaa'
const B = 'bbbbbbbbbbb'
const meta = { title: 'T', channel: 'C', channelUrl: 'https://www.youtube.com/@c' }
const saved = setTags(addVideo(LOCAL_DEFAULTS, A, meta), A, ['Music'])

test('round trip restores the list', () => {
  const backup = parseBackup(JSON.stringify(createBackup(saved)))
  expect(mergeBackup(LOCAL_DEFAULTS, backup)).toEqual(saved)
})

test('merge keeps current entries and appends new ones', () => {
  const current = addVideo(addVideo(LOCAL_DEFAULTS, B, meta), A, { ...meta, title: 'Current' })
  const merged = mergeBackup(current, createBackup(saved))
  expect(merged.order).toEqual([B, A])
  expect(merged.videos[A]?.title).toBe('Current')
})

test.each([
  'nope',
  '[]',
  '{"version":1}',
  JSON.stringify({ ...createBackup(saved), videos: { bad: {} } }),
  JSON.stringify({ ...createBackup(saved), tagVolumes: { Music: 'loud' } }),
])('rejects %s', (text) => expect(() => parseBackup(text)).toThrow())
